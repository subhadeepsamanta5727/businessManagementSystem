import express from 'express';
import { z } from 'zod';
import Role from '../models/Role.js';
import User from '../models/User.js';
import { PERMISSION_MODULES } from '../config/constants.js';
import { authenticate, invalidateAuthCache, requirePermission } from '../middleware/auth.js';
import { ensureObjectId, validateBody } from '../middleware/validate.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();

router.use(authenticate);

router.get('/modules', requirePermission('rbac', 'view'), (_req, res) => {
  res.json({ modules: PERMISSION_MODULES });
});

router.get('/roles', requirePermission('rbac', 'view'), async (_req, res, next) => {
  try {
    const roles = await Role.find().sort({ isSuperAdmin: -1, name: 1 }).lean();
    res.json({ roles });
  } catch (err) {
    next(err);
  }
});

const roleSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(240).optional().default(''),
  permissions: z.record(z.record(z.boolean())).default({}),
});

router.post('/roles', requirePermission('rbac', 'create'), validateBody(roleSchema), async (req, res, next) => {
  try {
    const role = await Role.create({
      name: req.validatedBody.name,
      description: req.validatedBody.description,
      permissions: req.validatedBody.permissions,
    });
    await recordAudit({
      req,
      module: 'rbac',
      action: 'create',
      entityId: role._id,
      summary: `Created role ${role.name}`,
    });
    res.status(201).json({ role });
  } catch (err) {
    next(err);
  }
});

router.put('/roles/:id', requirePermission('rbac', 'edit'), ensureObjectId(), validateBody(roleSchema), async (req, res, next) => {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ message: 'Role not found' });
    if (role.isSuperAdmin && !req.user.role.isSuperAdmin) {
      return res.status(403).json({ message: 'Only Super Admin can modify Super Admin role' });
    }

    role.name = req.validatedBody.name;
    role.description = req.validatedBody.description;
    if (!role.isSuperAdmin) {
      role.permissions = req.validatedBody.permissions;
    }
    await role.save();

    // Revoke active sessions for users in this role so permission changes take immediate effect
    await User.updateMany({ role: role._id }, { $inc: { tokenVersion: 1 } });
    invalidateAuthCache();

    await recordAudit({
      req,
      module: 'rbac',
      action: 'edit',
      entityId: role._id,
      summary: `Updated role permissions for ${role.name}`,
    });
    res.json({ role });
  } catch (err) {
    next(err);
  }
});

router.delete('/roles/:id', requirePermission('rbac', 'delete'), ensureObjectId(), async (req, res, next) => {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ message: 'Role not found' });
    if (role.isSuperAdmin || role.isSystem) {
      return res.status(400).json({ message: 'System or Super Admin roles cannot be deleted' });
    }
    const assigned = await User.countDocuments({ role: role._id });
    if (assigned > 0) {
      return res.status(400).json({ message: `Cannot delete role assigned to ${assigned} user(s)` });
    }
    await role.deleteOne();
    await recordAudit({
      req,
      module: 'rbac',
      action: 'delete',
      entityId: role._id,
      summary: `Deleted role ${role.name}`,
    });
    res.json({ message: 'Role deleted' });
  } catch (err) {
    next(err);
  }
});

router.get('/users', requirePermission('rbac', 'view'), async (_req, res, next) => {
  try {
    const users = await User.find().populate('role', 'name isSuperAdmin').sort({ createdAt: -1 }).lean();
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

const createUserSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().max(30).optional().default(''),
  password: z.string().min(8).max(100),
  role: z.string().min(1),
  isActive: z.boolean().optional().default(true),
});

router.post('/users', requirePermission('rbac', 'create'), validateBody(createUserSchema), async (req, res, next) => {
  try {
    const { name, email, phone, password, role, isActive } = req.validatedBody;
    const roleDoc = await Role.findById(role);
    if (!roleDoc) return res.status(400).json({ message: 'Invalid role' });
    if (roleDoc.isSuperAdmin && !req.user.role.isSuperAdmin) {
      return res.status(403).json({ message: 'Only Super Admin can assign Super Admin role' });
    }

    const passwordHash = await User.hashPassword(password);
    const created = await User.create({
      name,
      email: email.toLowerCase(),
      phone,
      passwordHash,
      role: roleDoc._id,
      isActive,
    });
    const populated = await User.findById(created._id).populate('role', 'name isSuperAdmin');
    await recordAudit({
      req,
      module: 'rbac',
      action: 'create',
      entityId: created._id,
      summary: `Added user ${created.email} with role ${roleDoc.name}`,
    });
    res.status(201).json({ user: populated });
  } catch (err) {
    next(err);
  }
});

const updateUserSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).optional(),
  role: z.string().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(100).optional(),
});

router.put('/users/:id', requirePermission('rbac', 'edit'), ensureObjectId(), validateBody(updateUserSchema), async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id).populate('role');
    if (!target) return res.status(404).json({ message: 'User not found' });

    if (target.role?.isSuperAdmin && req.validatedBody.isActive === false) {
      const activeAdmins = await User.countDocuments({ role: target.role._id, isActive: true });
      if (activeAdmins <= 1) {
        return res.status(400).json({ message: 'Cannot deactivate the last active Super Admin' });
      }
    }

    if (req.validatedBody.role) {
      const nextRole = await Role.findById(req.validatedBody.role);
      if (!nextRole) return res.status(400).json({ message: 'Invalid role' });
      if (nextRole.isSuperAdmin && !req.user.role.isSuperAdmin) {
        return res.status(403).json({ message: 'Only Super Admin can assign Super Admin role' });
      }
      if (target.role?.isSuperAdmin && !nextRole.isSuperAdmin) {
        const activeAdmins = await User.countDocuments({ role: target.role._id, isActive: true });
        if (activeAdmins <= 1) {
          return res.status(400).json({ message: 'Cannot downgrade the last Super Admin' });
        }
      }
      target.role = nextRole._id;
    }

    if (req.validatedBody.name !== undefined) target.name = req.validatedBody.name;
    if (req.validatedBody.phone !== undefined) target.phone = req.validatedBody.phone;
    if (req.validatedBody.isActive !== undefined) target.isActive = req.validatedBody.isActive;
    if (req.validatedBody.password) {
      target.passwordHash = await User.hashPassword(req.validatedBody.password);
    }

    target.tokenVersion += 1;
    await target.save();
    invalidateAuthCache(target._id);

    const populated = await User.findById(target._id).populate('role', 'name isSuperAdmin');
    await recordAudit({
      req,
      module: 'rbac',
      action: 'edit',
      entityId: target._id,
      summary: `Updated user ${target.email}`,
    });
    res.json({ user: populated });
  } catch (err) {
    next(err);
  }
});

router.delete('/users/:id', requirePermission('rbac', 'delete'), ensureObjectId(), async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id).populate('role');
    if (!target) return res.status(404).json({ message: 'User not found' });
    if (String(target._id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }
    if (target.role?.isSuperAdmin) {
      const activeAdmins = await User.countDocuments({ role: target.role._id, isActive: true });
      if (activeAdmins <= 1) {
        return res.status(400).json({ message: 'Cannot delete the last Super Admin' });
      }
    }
    await target.deleteOne();
    invalidateAuthCache(target._id);
    await recordAudit({
      req,
      module: 'rbac',
      action: 'delete',
      entityId: target._id,
      summary: `Deleted user ${target.email}`,
    });
    res.json({ message: 'User deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
