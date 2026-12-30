import express from 'express';
import { z } from 'zod';
import Payment from '../models/Payment.js';
import Party from '../models/Party.js';
import Voucher from '../models/Voucher.js';
import BusinessSettings from '../models/BusinessSettings.js';
import LedgerEntry from '../models/LedgerEntry.js';
import { authenticate, checkPeriodLock, requirePermission } from '../middleware/auth.js';
import { ensureObjectId, validateBody } from '../middleware/validate.js';
import { nextNumber } from '../services/counterService.js';
import { postPaymentLedger } from '../services/accountingService.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();
router.use(authenticate);

const safeImageDataUrl = z
  .string()
  .max(2_000_000)
  .refine((v) => v === '' || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(v), 'Only PNG/JPG/WEBP base64 images allowed');

const paymentSchema = z.object({
  paymentType: z.enum(['payment_in', 'payment_out']),
  date: z.string(),
  partyId: z.string().min(1),
  amount: z.number().positive(),
  paymentMode: z.enum(['cash', 'bank', 'upi', 'cheque', 'card']).default('bank'),
  referenceNo: z.string().max(80).optional().default(''),
  upiId: z.string().max(120).optional().default(''),
  proofImageDataUrl: safeImageDataUrl.optional().default(''),
  notes: z.string().max(400).optional().default(''),
  allocations: z
    .array(
      z.object({
        voucherId: z.string().min(1),
        amountApplied: z.number().positive(),
      })
    )
    .optional()
    .default([]),
});

router.get('/', requirePermission('payments', 'view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.type) filter.paymentType = req.query.type;
    const payments = await Payment.find(filter)
      .populate('allocations.voucherId', 'date grandTotal paidAmount balanceAmount')
      .sort({ date: -1, createdAt: -1 })
      .limit(1000)
      .lean();
    res.json({ payments });
  } catch (err) {
    next(err);
  }
});

router.get('/unpaid-bills/:partyId', requirePermission('payments', 'view'), ensureObjectId('partyId'), async (req, res, next) => {
  try {
    const vType = req.query.paymentType === 'payment_out' ? 'purchase' : 'sales';
    const bills = await Voucher.find({
      partyId: req.params.partyId,
      voucherType: vType,
      status: 'posted',
      balanceAmount: { $gt: 0 },
    })
      .sort({ date: 1 })
      .select('voucherNo date grandTotal paidAmount balanceAmount paymentStatus')
      .lean();
    res.json({ bills });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('payments', 'create'), validateBody(paymentSchema), async (req, res, next) => {
  try {
    const d = req.validatedBody;
    await checkPeriodLock(d.date);

    const [party, biz] = await Promise.all([
      Party.findById(d.partyId).lean(),
      BusinessSettings.findOne({ singletonKey: 'default' }).lean(),
    ]);
    if (!party) return res.status(400).json({ message: 'Party not found' });

    const prefix =
      d.paymentType === 'payment_in'
        ? biz?.prefixes?.paymentIn || 'RCPT-26-'
        : biz?.prefixes?.paymentOut || 'PAY-26-';
    const paymentNo = await nextNumber(d.paymentType, prefix);

    const verifiedAllocations = [];
    let totalAllocated = 0;

    for (const alloc of d.allocations) {
      const bill = await Voucher.findById(alloc.voucherId);
      if (!bill || bill.status !== 'posted' || String(bill.partyId) !== String(party._id)) continue;
      const applyAmt = Math.min(alloc.amountApplied, bill.balanceAmount, d.amount - totalAllocated);
      if (applyAmt <= 0) continue;

      bill.paidAmount = Math.round((bill.paidAmount + applyAmt) * 100) / 100;
      bill.balanceAmount = Math.max(0, Math.round((bill.grandTotal - bill.paidAmount) * 100) / 100);
      bill.paymentStatus = bill.balanceAmount === 0 ? 'paid' : 'partial';
      await bill.save();

      verifiedAllocations.push({
        voucherId: bill._id,
        voucherNo: bill.voucherNo,
        amountApplied: applyAmt,
      });
      totalAllocated = Math.round((totalAllocated + applyAmt) * 100) / 100;
    }

    const payment = await Payment.create({
      paymentType: d.paymentType,
      paymentNo,
      date: new Date(d.date),
      partyId: party._id,
      partyName: party.name,
      amount: d.amount,
      paymentMode: d.paymentMode,
      referenceNo: d.referenceNo,
      upiId: d.upiId,
      proofImageDataUrl: d.proofImageDataUrl,
      allocations: verifiedAllocations,
      notes: d.notes,
      status: 'posted',
      createdBy: req.user._id,
    });

    await postPaymentLedger(payment, req.user._id);
    await recordAudit({
      req,
      module: 'payments',
      action: 'create',
      entityId: payment._id,
      summary: `Recorded ${d.paymentType} ${paymentNo} for ${party.name} (₹${d.amount})`,
    });

    const populated = await Payment.findById(payment._id)
      .populate('allocations.voucherId', 'date grandTotal paidAmount balanceAmount')
      .lean();

    res.status(201).json({ payment: populated || payment });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', requirePermission('payments', 'delete'), ensureObjectId(), async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    if (payment.status === 'cancelled') return res.status(400).json({ message: 'Already cancelled' });
    await checkPeriodLock(payment.date);

    await LedgerEntry.updateMany({ voucherId: payment._id, isReversed: false }, { $set: { isReversed: true } });

    const balanceRevert = payment.paymentType === 'payment_in' ? payment.amount : -payment.amount;
    await Party.findByIdAndUpdate(payment.partyId, { $inc: { currentBalance: balanceRevert } });

    for (const alloc of payment.allocations || []) {
      const bill = await Voucher.findById(alloc.voucherId);
      if (bill) {
        bill.paidAmount = Math.max(0, Math.round((bill.paidAmount - alloc.amountApplied) * 100) / 100);
        bill.balanceAmount = Math.round((bill.grandTotal - bill.paidAmount) * 100) / 100;
        bill.paymentStatus = bill.paidAmount === 0 ? 'unpaid' : bill.balanceAmount === 0 ? 'paid' : 'partial';
        await bill.save();
      }
    }

    payment.status = 'cancelled';
    await payment.save();

    await recordAudit({
      req,
      module: 'payments',
      action: 'cancel',
      entityId: payment._id,
      summary: `Cancelled ${payment.paymentType} ${payment.paymentNo}`,
    });

    res.json({ payment });
  } catch (err) {
    next(err);
  }
});

export default router;
