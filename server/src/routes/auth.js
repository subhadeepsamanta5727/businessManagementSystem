import express from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import User from '../models/User.js';
import { authenticate, invalidateAuthCache, signAccessToken, signRefreshToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please wait 15 minutes.' },
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

function setRefreshCookie(res, token) {
  res.cookie('bms_refresh', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post('/login', loginLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash').populate('role');
    if (!user || !user.isActive || !user.role) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      return res.status(423).json({ message: 'Account temporarily locked due to failed logins. Try again later.' });
    }

    const ok = await user.verifyPassword(password);
    if (!ok) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const update = { failedLoginAttempts: attempts };
      if (attempts >= 5) {
        update.lockUntil = new Date(Date.now() + 10 * 60 * 1000);
        update.failedLoginAttempts = 0;
      }
      await User.findByIdAndUpdate(user._id, update);
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    await User.findByIdAndUpdate(user._id, {
      failedLoginAttempts: 0,
      lockUntil: null,
      lastLoginAt: new Date(),
    });

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    setRefreshCookie(res, refreshToken);

    await recordAudit({
      req,
      user,
      module: 'auth',
      action: 'login',
      entityId: user._id,
      summary: `User ${user.email} signed in`,
    });

    res.json({
      accessToken,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res) => {
  try {
    const token = req.cookies?.bms_refresh;
    if (!token) return res.status(401).json({ message: 'No refresh token' });

    const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(payload.sub).populate('role');
    if (!user || !user.isActive || !user.role || user.tokenVersion !== payload.tv) {
      return res.status(401).json({ message: 'Session expired' });
    }

    const accessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    setRefreshCookie(res, newRefreshToken);

    res.json({
      accessToken,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch {
    res.status(401).json({ message: 'Invalid refresh token' });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('bms_refresh', { path: '/api/auth' });
  res.json({ message: 'Signed out' });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(4),
  newPassword: z.string().min(8).max(100),
});

router.post('/change-password', authenticate, validateBody(changePasswordSchema), async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+passwordHash');
    const ok = await user.verifyPassword(req.validatedBody.currentPassword);
    if (!ok) return res.status(400).json({ message: 'Current password is incorrect' });

    user.passwordHash = await User.hashPassword(req.validatedBody.newPassword);
    user.tokenVersion += 1;
    await user.save();
    invalidateAuthCache(user._id);

    await recordAudit({
      req,
      module: 'auth',
      action: 'change_password',
      entityId: user._id,
      summary: `User ${user.email} changed password`,
    });

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
