import express from 'express';
import { z } from 'zod';
import Expense from '../models/Expense.js';
import BusinessSettings from '../models/BusinessSettings.js';
import LedgerEntry from '../models/LedgerEntry.js';
import { authenticate, checkPeriodLock, requirePermission } from '../middleware/auth.js';
import { ensureObjectId, validateBody } from '../middleware/validate.js';
import { nextNumber } from '../services/counterService.js';
import { postExpenseLedger } from '../services/accountingService.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();
router.use(authenticate);

const expenseSchema = z.object({
  date: z.string(),
  category: z.string().min(1).max(80),
  vendorName: z.string().max(120).optional().default(''),
  partyId: z.string().nullable().optional(),
  paymentMode: z.enum(['cash', 'bank', 'upi', 'card']).default('cash'),
  amount: z.number().positive(),
  gstApplicable: z.boolean().optional().default(false),
  gstRate: z.number().min(0).max(28).optional().default(0),
  referenceNo: z.string().max(80).optional().default(''),
  notes: z.string().max(400).optional().default(''),
});

router.get('/', requirePermission('expenses', 'view'), async (_req, res, next) => {
  try {
    const expenses = await Expense.find().sort({ date: -1, createdAt: -1 }).limit(1000).lean();
    res.json({ expenses });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('expenses', 'create'), validateBody(expenseSchema), async (req, res, next) => {
  try {
    const d = req.validatedBody;
    await checkPeriodLock(d.date);
    const biz = await BusinessSettings.findOne({ singletonKey: 'default' }).lean();
    const expenseNo = await nextNumber('expense', biz?.prefixes?.expense || 'EXP-26-');

    const gstAmount = d.gstApplicable ? Math.round(((d.amount * d.gstRate) / 100) * 100) / 100 : 0;
    const totalAmount = Math.round((d.amount + gstAmount) * 100) / 100;

    const expense = await Expense.create({
      ...d,
      date: new Date(d.date),
      expenseNo,
      gstAmount,
      totalAmount,
      status: 'posted',
      createdBy: req.user._id,
    });

    await postExpenseLedger(expense, req.user._id);
    await recordAudit({
      req,
      module: 'expenses',
      action: 'create',
      entityId: expense._id,
      summary: `Recorded expense ${expenseNo} (${expense.category}: ₹${totalAmount})`,
    });

    res.status(201).json({ expense });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', requirePermission('expenses', 'delete'), ensureObjectId(), async (req, res, next) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) return res.status(404).json({ message: 'Expense not found' });
    if (expense.status === 'cancelled') return res.status(400).json({ message: 'Already cancelled' });
    await checkPeriodLock(expense.date);

    await LedgerEntry.updateMany({ voucherId: expense._id, isReversed: false }, { $set: { isReversed: true } });
    expense.status = 'cancelled';
    await expense.save();

    await recordAudit({
      req,
      module: 'expenses',
      action: 'cancel',
      entityId: expense._id,
      summary: `Cancelled expense ${expense.expenseNo}`,
    });

    res.json({ expense });
  } catch (err) {
    next(err);
  }
});

export default router;
