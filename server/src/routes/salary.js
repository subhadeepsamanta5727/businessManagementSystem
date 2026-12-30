import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import SalaryRun from '../models/SalaryRun.js';
import Employee from '../models/Employee.js';
import BusinessSettings from '../models/BusinessSettings.js';
import LedgerEntry from '../models/LedgerEntry.js';
import { authenticate, checkPeriodLock, requirePermission } from '../middleware/auth.js';
import { ensureObjectId, validateBody } from '../middleware/validate.js';
import { nextNumber } from '../services/counterService.js';
import { postSalaryAdvanceLedger, postSalaryLedger } from '../services/accountingService.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();
router.use(authenticate);

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const salarySchema = z.object({
  employeeId: z.string().min(1),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  payDate: z.string(),
  workingDays: z.number().min(1).max(31).default(30),
  presentDays: z.number().min(0).max(31).default(30),
  basicSalary: z.number().min(0).optional(),
  hra: z.number().min(0).optional().default(0),
  allowances: z.number().min(0).optional(),
  overtime: z.number().min(0).optional().default(0),
  bonus: z.number().min(0).optional().default(0),
  pfEmployee: z.number().min(0).optional().default(0),
  esiEmployee: z.number().min(0).optional().default(0),
  professionalTax: z.number().min(0).optional().default(0),
  tds: z.number().min(0).optional().default(0),
  deductions: z.number().min(0).optional().default(0),
  advanceRecovered: z.number().min(0).optional().default(0),
  employerPf: z.number().min(0).optional().default(0),
  employerEsi: z.number().min(0).optional().default(0),
  paymentMode: z.enum(['bank', 'cash', 'upi', 'cheque']).default('bank'),
  referenceNo: z.string().max(80).optional().default(''),
  notes: z.string().max(400).optional().default(''),
});

router.get('/', requirePermission('salary', 'view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.month) filter.month = req.query.month;
    const salaries = await SalaryRun.find(filter)
      .populate('employeeId', 'designation department bankName accountNumber ifsc pan uanNumber esiNumber')
      .sort({ payDate: -1, createdAt: -1 })
      .lean();
    res.json({ salaries });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('salary', 'create'), validateBody(salarySchema), async (req, res, next) => {
  try {
    const d = req.validatedBody;
    await checkPeriodLock(d.payDate);

    const [emp, biz] = await Promise.all([
      Employee.findById(d.employeeId),
      BusinessSettings.findOne({ singletonKey: 'default' }).lean(),
    ]);
    if (!emp) return res.status(404).json({ message: 'Employee not found' });

    const ratio = Math.min(1, d.presentDays / d.workingDays);
    const lopDays = Math.max(0, round2(d.workingDays - d.presentDays));
    const basicSalary = d.basicSalary !== undefined ? round2(d.basicSalary) : round2(emp.baseSalary * ratio);
    const hra = round2(d.hra || 0);
    const allowances = d.allowances !== undefined ? round2(d.allowances) : round2(emp.allowances * ratio);
    const overtime = round2(d.overtime || 0);
    const bonus = round2(d.bonus || 0);

    const grossPay = round2(basicSalary + hra + allowances + overtime + bonus);

    const pfEmployee = round2(d.pfEmployee || 0);
    const esiEmployee = round2(d.esiEmployee || 0);
    const professionalTax = round2(d.professionalTax || 0);
    const tds = round2(d.tds || 0);
    const deductions = round2(d.deductions || 0);
    const advRecover = round2(Math.min(d.advanceRecovered || 0, emp.advanceBalance || 0));

    const totalDeductions = round2(pfEmployee + esiEmployee + professionalTax + tds + deductions + advRecover);
    const netPay = Math.max(0, round2(grossPay - totalDeductions));

    const salaryNo = await nextNumber('salary', biz?.prefixes?.salary || 'SAL-26-');
    const salaryRun = await SalaryRun.create({
      salaryNo,
      employeeId: emp._id,
      employeeName: emp.name,
      empCode: emp.empCode,
      month: d.month,
      payDate: new Date(d.payDate),
      workingDays: d.workingDays,
      presentDays: d.presentDays,
      lopDays,
      basicSalary,
      hra,
      allowances,
      overtime,
      bonus,
      pfEmployee,
      esiEmployee,
      professionalTax,
      tds,
      deductions,
      advanceRecovered: advRecover,
      employerPf: round2(d.employerPf || 0),
      employerEsi: round2(d.employerEsi || 0),
      grossPay,
      totalDeductions,
      netPay,
      paymentMode: d.paymentMode,
      referenceNo: d.referenceNo,
      status: 'paid',
      notes: d.notes,
      createdBy: req.user._id,
    });

    if (advRecover > 0) {
      emp.advanceBalance = Math.max(0, round2(emp.advanceBalance - advRecover));
      await emp.save();
    }

    await postSalaryLedger(salaryRun, req.user._id);
    await recordAudit({
      req,
      module: 'salary',
      action: 'create',
      entityId: salaryRun._id,
      summary: `Paid salary ${salaryNo} to ${emp.name} for ${d.month} (₹${netPay})`,
    });

    const populated = await SalaryRun.findById(salaryRun._id)
      .populate('employeeId', 'designation department bankName accountNumber ifsc pan uanNumber esiNumber')
      .lean();
    res.status(201).json({ salary: populated || salaryRun });
  } catch (err) {
    next(err);
  }
});

const advanceSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string(),
  amount: z.number().positive(),
  paymentMode: z.enum(['bank', 'cash', 'upi', 'cheque']).default('cash'),
  referenceNo: z.string().max(80).optional().default(''),
});

router.post('/advance', requirePermission('salary', 'create'), validateBody(advanceSchema), async (req, res, next) => {
  try {
    const d = req.validatedBody;
    await checkPeriodLock(d.date);
    const emp = await Employee.findById(d.employeeId);
    if (!emp) return res.status(404).json({ message: 'Employee not found' });

    emp.advanceBalance = round2((emp.advanceBalance || 0) + d.amount);
    await emp.save();

    const advNo = await nextNumber('salary_advance', 'ADV-26-');
    const advanceId = new mongoose.Types.ObjectId();
    await postSalaryAdvanceLedger({
      advanceId,
      advanceNo: advNo,
      date: new Date(d.date),
      employeeName: emp.name,
      amount: d.amount,
      paymentMode: d.paymentMode,
      userId: req.user._id,
    });

    await recordAudit({
      req,
      module: 'salary',
      action: 'advance',
      entityId: emp._id,
      summary: `Issued salary advance ${advNo} to ${emp.name} (₹${d.amount})`,
    });

    res.status(201).json({ employee: emp, advanceNo: advNo });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', requirePermission('salary', 'delete'), ensureObjectId(), async (req, res, next) => {
  try {
    const sal = await SalaryRun.findById(req.params.id);
    if (!sal) return res.status(404).json({ message: 'Salary run not found' });
    if (sal.status === 'cancelled') return res.status(400).json({ message: 'Already cancelled' });
    await checkPeriodLock(sal.payDate);

    await LedgerEntry.updateMany({ voucherId: sal._id, isReversed: false }, { $set: { isReversed: true } });
    if (sal.advanceRecovered > 0) {
      await Employee.findByIdAndUpdate(sal.employeeId, { $inc: { advanceBalance: sal.advanceRecovered } });
    }
    sal.status = 'cancelled';
    await sal.save();

    res.json({ salary: sal });
  } catch (err) {
    next(err);
  }
});

export default router;
