import express from 'express';
import { z } from 'zod';
import Voucher from '../models/Voucher.js';
import Payment from '../models/Payment.js';
import Party from '../models/Party.js';
import Item from '../models/Item.js';
import Warehouse from '../models/Warehouse.js';
import BusinessSettings from '../models/BusinessSettings.js';
import { authenticate, checkPeriodLock, hasPermission } from '../middleware/auth.js';
import { ensureObjectId, validateBody } from '../middleware/validate.js';
import { nextNumber } from '../services/counterService.js';
import { calculateVoucherTotals } from '../services/gstService.js';
import { postPaymentLedger, postVoucherLedger, reverseVoucherLedger } from '../services/accountingService.js';
import { applyVoucherStock, ensureDefaultWarehouse } from '../services/stockService.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();
router.use(authenticate);

const MODULE_BY_TYPE = {
  sales: 'sales',
  estimate: 'estimates',
  credit_note: 'creditNotes',
  purchase: 'purchases',
  debit_note: 'debitNotes',
};

const PREFIX_KEY_BY_TYPE = {
  sales: 'sales',
  estimate: 'estimate',
  credit_note: 'creditNote',
  purchase: 'purchase',
  debit_note: 'debitNote',
};

function requireVoucherPerm(action) {
  return (req, res, next) => {
    const vType = req.body?.voucherType || req.query?.type || req.voucherDoc?.voucherType;
    const mod = MODULE_BY_TYPE[vType];
    if (!mod) return res.status(400).json({ message: 'Invalid voucherType' });
    if (!hasPermission(req.user.role, mod, action)) {
      return res.status(403).json({ message: `Access denied: missing '${mod}:${action}' permission` });
    }
    next();
  };
}

const lineSchema = z.object({
  itemId: z.string().min(1),
  itemName: z.string().optional(),
  description: z.string().max(400).optional(),
  serialNo: z.string().max(300).optional().default(''),
  hsnSac: z.string().max(20).optional(),
  unit: z.string().max(20).optional(),
  warehouseId: z.string().nullable().optional(),
  qty: z.number().positive(),
  rate: z.number().min(0),
  mrp: z.number().min(0).optional(),
  discountPercent: z.number().min(0).max(100).optional().default(0),
  discountAmount: z.number().min(0).optional(),
  gstRate: z.number().min(0).max(28).optional(),
  taxInclusive: z.boolean().optional(),
});

const voucherSchema = z.object({
  voucherType: z.enum(['sales', 'estimate', 'credit_note', 'purchase', 'debit_note']),
  date: z.string(),
  dueDate: z.string().nullable().optional(),
  partyId: z.string().min(1),
  placeOfSupplyCode: z.string().max(5).optional(),
  placeOfSupplyName: z.string().max(80).optional(),
  shippingAddress: z.string().max(400).optional(),
  referenceVoucherId: z.string().nullable().optional(),
  referenceVoucherNo: z.string().max(60).optional(),
  poNumber: z.string().max(60).optional(),
  ewayBillNo: z.string().max(60).optional(),
  vehicleNo: z.string().max(40).optional(),
  transportType: z.string().max(40).optional(),
  transportName: z.string().max(120).optional(),
  transportNumber: z.string().max(80).optional(),
  taxMode: z.enum(['exclusive', 'inclusive']).optional(),
  additionalChargesLabel: z.string().max(80).optional().default('Delivery Charges'),
  additionalCharges: z.number().min(0).optional().default(0),
  additionalChargesGstRate: z.number().min(0).max(28).optional().default(0),
  isReverseCharge: z.boolean().optional().default(false),
  receivedAmount: z.number().min(0).optional().default(0),
  paymentMode: z.enum(['cash', 'bank', 'upi', 'cheque', 'card']).optional().default('cash'),
  templateId: z.string().nullable().optional(),
  notes: z.string().max(1000).optional().default(''),
  terms: z.string().max(2000).optional().default(''),
  items: z.array(lineSchema).min(1),
});

router.get('/last-rate', async (req, res, next) => {
  try {
    const { partyId, itemId, voucherType = 'sales' } = req.query;
    if (!partyId || !itemId) return res.json({ lastRate: null });
    const latest = await Voucher.findOne({
      voucherType,
      partyId,
      status: 'posted',
      'items.itemId': itemId,
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();

    const matched = latest?.items?.find((i) => String(i.itemId) === String(itemId));
    res.json({ lastRate: matched ? matched.rate : null, lastDate: latest?.date || null });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireVoucherPerm('view'), async (req, res, next) => {
  try {
    const { type, partyId, status, search } = req.query;
    const filter = { voucherType: type };
    if (partyId) filter.partyId = partyId;
    if (status) filter.status = status;
    if (search) {
      const q = String(search).trim();
      filter.$or = [
        { voucherNo: { $regex: q, $options: 'i' } },
        { partyName: { $regex: q, $options: 'i' } },
        { poNumber: { $regex: q, $options: 'i' } },
      ];
    }

    const vouchers = await Voucher.find(filter).sort({ date: -1, createdAt: -1 }).limit(1000).lean();
    res.json({ vouchers });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', ensureObjectId(), async (req, res, next) => {
  try {
    const voucher = await Voucher.findById(req.params.id).lean();
    if (!voucher) return res.status(404).json({ message: 'Voucher not found' });
    const mod = MODULE_BY_TYPE[voucher.voucherType] || 'warehouses';
    if (!hasPermission(req.user.role, mod, 'view')) {
      return res.status(403).json({ message: 'Access denied' });
    }
    res.json({ voucher });
  } catch (err) {
    next(err);
  }
});

async function buildAndComputeVoucher(payload, user) {
  const [biz, party, defaultWh, warehouses, itemsDocs] = await Promise.all([
    BusinessSettings.findOne({ singletonKey: 'default' }).lean(),
    Party.findById(payload.partyId).lean(),
    ensureDefaultWarehouse(),
    Warehouse.find().lean(),
    Item.find({ _id: { $in: payload.items.map((l) => l.itemId) } }).lean(),
  ]);

  if (!party) {
    const err = new Error('Selected party not found');
    err.statusCode = 400;
    throw err;
  }

  const itemDocsMap = new Map(itemsDocs.map((d) => [String(d._id), d]));
  const warehouseDocsMap = new Map(warehouses.map((w) => [String(w._id), w]));
  const posCode = payload.placeOfSupplyCode || party.stateCode || biz?.stateCode || '27';
  const posName = payload.placeOfSupplyName || party.stateName || biz?.stateName || 'Maharashtra';

  const totals = calculateVoucherTotals({
    rawItems: payload.items,
    itemDocsMap,
    warehouseDocsMap,
    defaultWarehouse: defaultWh,
    businessSettings: biz,
    placeOfSupplyCode: posCode,
    taxMode: payload.taxMode,
    additionalCharges: payload.additionalCharges,
    additionalChargesGstRate: payload.additionalChargesGstRate,
  });

  const needsApproval =
    biz?.enableMakerChecker &&
    payload.voucherType !== 'estimate' &&
    totals.grandTotal >= (biz.approvalThresholdAmount || 100000) &&
    !hasPermission(user.role, MODULE_BY_TYPE[payload.voucherType], 'approve');

  return {
    biz,
    party,
    posCode,
    posName,
    totals,
    status: needsApproval ? 'pending_approval' : 'posted',
  };
}

router.post('/', requireVoucherPerm('create'), validateBody(voucherSchema), async (req, res, next) => {
  try {
    const payload = req.validatedBody;
    await checkPeriodLock(payload.date);

    const { biz, party, posCode, posName, totals, status } = await buildAndComputeVoucher(payload, req.user);
    const prefixKey = PREFIX_KEY_BY_TYPE[payload.voucherType];
    const prefix = biz?.prefixes?.[prefixKey] || `${payload.voucherType.toUpperCase()}-`;
    const voucherNo = await nextNumber(payload.voucherType, prefix);

    const isEstimate = payload.voucherType === 'estimate';
    const supportsImmediatePay = payload.voucherType === 'sales' || payload.voucherType === 'purchase';
    const paidAmount =
      supportsImmediatePay && status === 'posted'
        ? Math.min(totals.grandTotal, Math.round(Number(payload.receivedAmount || 0) * 100) / 100)
        : 0;
    const balanceAmount = isEstimate ? 0 : Math.max(0, Math.round((totals.grandTotal - paidAmount) * 100) / 100);
    const paymentStatus = isEstimate
      ? 'na'
      : paidAmount <= 0
      ? 'unpaid'
      : balanceAmount === 0
      ? 'paid'
      : 'partial';

    const voucher = await Voucher.create({
      voucherType: payload.voucherType,
      voucherNo,
      date: new Date(payload.date),
      dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
      partyId: party._id,
      partyName: party.name,
      partyGstin: party.gstin || '',
      partyPhone: party.phone || '',
      partyAddress: party.billingAddress || '',
      shippingAddress: payload.shippingAddress || party.shippingAddress || party.billingAddress || '',
      placeOfSupplyCode: posCode,
      placeOfSupplyName: posName,
      referenceVoucherId: payload.referenceVoucherId || null,
      referenceVoucherNo: payload.referenceVoucherNo || '',
      poNumber: payload.poNumber || '',
      ewayBillNo: payload.ewayBillNo || '',
      vehicleNo: payload.vehicleNo || '',
      transportType: payload.transportType || '',
      transportName: payload.transportName || '',
      transportNumber: payload.transportNumber || '',
      additionalChargesLabel: payload.additionalChargesLabel || 'Delivery Charges',
      isReverseCharge: Boolean(payload.isReverseCharge),
      templateId: payload.templateId || null,
      notes: payload.notes || '',
      terms: payload.terms || biz?.defaultTerms || '',
      ...totals,
      paidAmount,
      balanceAmount,
      paymentStatus,
      status,
      createdBy: req.user._id,
      approvedBy: status === 'posted' ? req.user._id : null,
    });

    if (status === 'posted' && !isEstimate) {
      await postVoucherLedger(voucher, req.user._id);
      await applyVoucherStock(voucher, false, req.user._id);

      if (paidAmount > 0 && (payload.voucherType === 'sales' || payload.voucherType === 'purchase')) {
        const pType = payload.voucherType === 'sales' ? 'payment_in' : 'payment_out';
        const pPrefix = pType === 'payment_in' ? biz?.prefixes?.paymentIn || 'RCPT-26-' : biz?.prefixes?.paymentOut || 'PAY-26-';
        const paymentNo = await nextNumber(pType, pPrefix);
        const payment = await Payment.create({
          paymentType: pType,
          paymentNo,
          date: voucher.date,
          partyId: party._id,
          partyName: party.name,
          amount: paidAmount,
          paymentMode: payload.paymentMode || 'cash',
          referenceNo: voucher.voucherNo,
          allocations: [{ voucherId: voucher._id, voucherNo: voucher.voucherNo, amountApplied: paidAmount }],
          notes: `Received with ${voucher.voucherNo}`,
          status: 'posted',
          createdBy: req.user._id,
        });
        await postPaymentLedger(payment, req.user._id);
      }
    }

    await recordAudit({
      req,
      module: MODULE_BY_TYPE[payload.voucherType],
      action: 'create',
      entityId: voucher._id,
      summary: `Created ${payload.voucherType} ${voucherNo} for ${party.name} (₹${voucher.grandTotal})`,
    });

    res.status(201).json({ voucher });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/approve', ensureObjectId(), async (req, res, next) => {
  try {
    const voucher = await Voucher.findById(req.params.id);
    if (!voucher) return res.status(404).json({ message: 'Voucher not found' });
    const mod = MODULE_BY_TYPE[voucher.voucherType];
    if (!hasPermission(req.user.role, mod, 'approve')) {
      return res.status(403).json({ message: `Missing '${mod}:approve' permission` });
    }
    if (voucher.status !== 'pending_approval') {
      return res.status(400).json({ message: 'Voucher is not pending approval' });
    }

    voucher.status = 'posted';
    voucher.approvedBy = req.user._id;
    await voucher.save();

    await postVoucherLedger(voucher, req.user._id);
    await applyVoucherStock(voucher, false, req.user._id);

    await recordAudit({
      req,
      module: mod,
      action: 'approve',
      entityId: voucher._id,
      summary: `Approved ${voucher.voucherType} ${voucher.voucherNo}`,
    });

    res.json({ voucher });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/convert-to-sale', ensureObjectId(), async (req, res, next) => {
  try {
    if (!hasPermission(req.user.role, 'sales', 'create')) {
      return res.status(403).json({ message: 'Missing sales:create permission' });
    }
    const estimate = await Voucher.findById(req.params.id).lean();
    if (!estimate || estimate.voucherType !== 'estimate') {
      return res.status(404).json({ message: 'Estimate not found' });
    }
    if (estimate.status === 'converted' || estimate.status === 'cancelled') {
      return res.status(400).json({ message: `Estimate already ${estimate.status}` });
    }

    const biz = await BusinessSettings.findOne({ singletonKey: 'default' }).lean();
    const voucherNo = await nextNumber('sales', biz?.prefixes?.sales || 'INV-26-');

    const { _id, createdAt: _c, updatedAt: _u, ...rest } = estimate;
    const sale = await Voucher.create({
      ...rest,
      voucherType: 'sales',
      voucherNo,
      date: new Date(),
      referenceVoucherId: estimate._id,
      referenceVoucherNo: estimate.voucherNo,
      paidAmount: 0,
      balanceAmount: estimate.grandTotal,
      paymentStatus: 'unpaid',
      status: 'posted',
      createdBy: req.user._id,
      approvedBy: req.user._id,
    });

    await Voucher.findByIdAndUpdate(estimate._id, { status: 'converted' });
    await postVoucherLedger(sale, req.user._id);
    await applyVoucherStock(sale, false, req.user._id);

    await recordAudit({
      req,
      module: 'sales',
      action: 'convert',
      entityId: sale._id,
      summary: `Converted estimate ${estimate.voucherNo} to sales invoice ${sale.voucherNo}`,
    });

    res.status(201).json({ voucher: sale });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', ensureObjectId(), async (req, res, next) => {
  try {
    const voucher = await Voucher.findById(req.params.id);
    if (!voucher) return res.status(404).json({ message: 'Voucher not found' });

    const mod = MODULE_BY_TYPE[voucher.voucherType] || 'warehouses';
    if (!hasPermission(req.user.role, mod, 'delete')) {
      return res.status(403).json({ message: `Missing '${mod}:delete' permission` });
    }
    if (voucher.status === 'cancelled') {
      return res.status(400).json({ message: 'Voucher already cancelled' });
    }
    await checkPeriodLock(voucher.date);

    const wasPosted = voucher.status === 'posted';
    if (wasPosted && voucher.voucherType !== 'estimate' && voucher.voucherType !== 'transfer') {
      const linkedPayments = await Payment.find({
        status: 'posted',
        'allocations.voucherId': voucher._id,
      });
      const autoNote = `Received with ${voucher.voucherNo}`;
      const externalPayments = linkedPayments.filter((p) => p.notes !== autoNote);
      if (externalPayments.length > 0) {
        return res.status(400).json({
          message: `Cannot cancel ${voucher.voucherNo}: cancel linked payment (${externalPayments.map((p) => p.paymentNo).join(', ')}) first.`,
        });
      }

      for (const autoPay of linkedPayments) {
        await reverseVoucherLedger(autoPay._id);
        if (autoPay.partyId) {
          const payRevert = autoPay.paymentType === 'payment_in' ? autoPay.amount : -autoPay.amount;
          await Party.findByIdAndUpdate(autoPay.partyId, { $inc: { currentBalance: payRevert } });
        }
        autoPay.status = 'cancelled';
        await autoPay.save();
      }

      await reverseVoucherLedger(voucher._id);
      if (voucher.partyId) {
        const balanceRevert =
          voucher.voucherType === 'sales' || voucher.voucherType === 'debit_note'
            ? -voucher.grandTotal
            : voucher.grandTotal;
        await Party.findByIdAndUpdate(voucher.partyId, { $inc: { currentBalance: balanceRevert } });
      }
      await applyVoucherStock(voucher, true, req.user._id);
    } else if (wasPosted && voucher.voucherType === 'transfer') {
      await applyVoucherStock(voucher, true, req.user._id);
    }

    voucher.status = 'cancelled';
    await voucher.save();

    await recordAudit({
      req,
      module: mod,
      action: 'cancel',
      entityId: voucher._id,
      summary: `Cancelled ${voucher.voucherType} ${voucher.voucherNo}`,
    });

    res.json({ voucher });
  } catch (err) {
    next(err);
  }
});

export default router;
