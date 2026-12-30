import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import BusinessSettings from '../models/BusinessSettings.js';

export function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), tv: user.tokenVersion },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m' }
  );
}

export function signRefreshToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), tv: user.tokenVersion },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );
}

const AUTH_CACHE_TTL_MS = 25_000;
const authCache = new Map();

export function invalidateAuthCache(userId = null) {
  if (userId) {
    authCache.delete(String(userId));
  } else {
    authCache.clear();
  }
}

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const cacheKey = String(payload.sub);
    const cached = authCache.get(cacheKey);
    let user = cached && cached.expiresAt > Date.now() ? cached.user : null;

    if (!user) {
      user = await User.findById(payload.sub).populate('role').lean();
      if (user) {
        authCache.set(cacheKey, { user, expiresAt: Date.now() + AUTH_CACHE_TTL_MS });
      }
    }

    if (!user || !user.isActive || !user.role) {
      authCache.delete(cacheKey);
      return res.status(401).json({ message: 'Account inactive or invalid' });
    }

    if (user.tokenVersion !== payload.tv) {
      authCache.delete(cacheKey);
      return res.status(401).json({ message: 'Session revoked. Please sign in again.' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired access token' });
  }
}

export function hasPermission(role, moduleKey, action) {
  if (!role) return false;
  if (role.isSuperAdmin) return true;
  return Boolean(role.permissions?.[moduleKey]?.[action]);
}

export function requirePermission(moduleKey, action) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    if (!hasPermission(req.user.role, moduleKey, action)) {
      return res.status(403).json({
        message: `Access denied: missing '${moduleKey}:${action}' permission`,
      });
    }
    next();
  };
}

export async function checkPeriodLock(dateValue) {
  if (!dateValue) return;
  const settings = await BusinessSettings.findOne({ singletonKey: 'default' }).lean();
  if (settings?.lockBeforeDate) {
    const targetDate = new Date(dateValue);
    const lockDate = new Date(settings.lockBeforeDate);
    if (targetDate <= lockDate) {
      const err = new Error(`Financial period locked on or before ${lockDate.toISOString().slice(0, 10)}`);
      err.statusCode = 400;
      throw err;
    }
  }
}
