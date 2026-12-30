import express from 'express';
import { z } from 'zod';
import Employee from '../models/Employee.js';
import { authenticate, hasPermission, requirePermission } from '../middleware/auth.js';
import { ensureObjectId, validateBody } from '../middleware/validate.js';
import { nextNumber } from '../services/counterService.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();
router.use(authenticate);

const employeeSchema = z.object({
  empCode: z.string().max(20).optional(),
  name: z.string().min(2).max(120),
  designation: z.string().max(80).optional().default('Staff'),
  department: z.string().max(80).optional().default('Operations'),
  phone: z.string().max(30).optional().default(''),
  email: z.string().max(120).optional().default(''),
  joinDate: z.string().optional(),
  baseSalary: z.number().min(0),
  allowances: z.number().min(0).optional().default(0),
  defaultDeductions: z.number().min(0).optional().default(0),
  bankName: z.string().max(80).optional().default(''),
  accountNumber: z.string().max(40).optional().default(''),
  ifsc: z.string().max(20).optional().default(''),
  upiId: z.string().max(80).optional().default(''),
  pan: z.string().max(20).optional().default(''),
  uanNumber: z.string().max(30).optional().default(''),
  esiNumber: z.string().max(30).optional().default(''),
  advanceBalance: z.number().min(0).optional().default(0),
  status: z.enum(['active', 'resigned']).optional().default('active'),
});

function maskAccount(acc) {
  if (!acc || acc.length <= 4) return acc || '';
  return `${'X'.repeat(acc.length - 4)}${acc.slice(-4)}`;
}

router.get('/', requirePermission('employees', 'view'), async (req, res, next) => {
  try {
    const canSeeSalary = hasPermission(req.user.role, 'salary', 'view') || hasPermission(req.user.role, 'employees', 'edit');
    const employees = await Employee.find().sort({ name: 1 }).lean();
    const safeList = canSeeSalary
      ? employees
      : employees.map((e) => ({
          ...e,
          accountNumber: maskAccount(e.accountNumber),
          pan: maskAccount(e.pan),
        }));
    res.json({ employees: safeList });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('employees', 'create'), validateBody(employeeSchema), async (req, res, next) => {
  try {
    const d = req.validatedBody;
    const empCode = d.empCode && d.empCode.trim() ? d.empCode.trim().toUpperCase() : await nextNumber('employee', 'EMP-', 3);
    const emp = await Employee.create({
      ...d,
      empCode,
      joinDate: d.joinDate ? new Date(d.joinDate) : new Date(),
    });
    await recordAudit({
      req,
      module: 'employees',
      action: 'create',
      entityId: emp._id,
      summary: `Added employee ${emp.name} (${emp.empCode})`,
    });
    res.status(201).json({ employee: emp });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requirePermission('employees', 'edit'), ensureObjectId(), validateBody(employeeSchema), async (req, res, next) => {
  try {
    const d = req.validatedBody;
    const emp = await Employee.findByIdAndUpdate(
      req.params.id,
      { ...d, ...(d.joinDate ? { joinDate: new Date(d.joinDate) } : {}) },
      { new: true }
    );
    if (!emp) return res.status(404).json({ message: 'Employee not found' });
    await recordAudit({
      req,
      module: 'employees',
      action: 'edit',
      entityId: emp._id,
      summary: `Updated employee ${emp.name}`,
    });
    res.json({ employee: emp });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id/status',
  requirePermission('employees', 'edit'),
  ensureObjectId(),
  validateBody(z.object({ status: z.enum(['active', 'resigned']) })),
  async (req, res, next) => {
    try {
      const emp = await Employee.findByIdAndUpdate(
        req.params.id,
        { status: req.validatedBody.status },
        { new: true }
      );
      if (!emp) return res.status(404).json({ message: 'Employee not found' });
      await recordAudit({
        req,
        module: 'employees',
        action: 'edit',
        entityId: emp._id,
        summary: `Updated status of employee ${emp.name} (${emp.empCode}) to ${emp.status}`,
      });
      res.json({ employee: emp });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', requirePermission('employees', 'delete'), ensureObjectId(), async (req, res, next) => {
  try {
    const emp = await Employee.findByIdAndUpdate(req.params.id, { status: 'resigned' }, { new: true });
    if (!emp) return res.status(404).json({ message: 'Employee not found' });
    res.json({ employee: emp });
  } catch (err) {
    next(err);
  }
});

export default router;
