import express from 'express';
import { z } from 'zod';
import Party from '../models/Party.js';
import LedgerEntry from '../models/LedgerEntry.js';
import Voucher from '../models/Voucher.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { ensureObjectId, validateBody } from '../middleware/validate.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();
router.use(authenticate);

const partySchema = z.object({
  name: z.string().min(1).max(140),
  partyType: z.enum(['customer', 'supplier', 'both']).default('customer'),
  gstRegistrationType: z.enum(['regular', 'composition', 'unregistered', 'consumer']).default('unregistered'),
  gstin: z.string().max(20).optional().default(''),
  pan: z.string().max(20).optional().default(''),
  phone: z.string().max(30).optional().default(''),
  email: z.string().max(120).optional().default(''),
  billingAddress: z.string().max(400).optional().default(''),
  shippingAddress: z.string().max(400).optional().default(''),
  stateCode: z.string().max(5).default('27'),
  stateName: z.string().max(80).default('Maharashtra'),
  creditLimit: z.number().min(0).default(0),
  creditDays: z.number().min(0).default(0),
  openingBalance: z.number().min(0).default(0),
  openingBalanceType: z.enum(['receivable', 'payable']).default('receivable'),
  notes: z.string().max(500).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

const inlinePartySchema = z
  .object({
    phone: z.string().max(30).optional(),
    email: z.string().max(120).optional(),
    creditLimit: z.number().min(0).optional(),
    creditDays: z.number().min(0).optional(),
    notes: z.string().max(500).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

router.get('/', requirePermission('parties', 'view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.type && ['customer', 'supplier'].includes(req.query.type)) {
      filter.partyType = { $in: [req.query.type, 'both'] };
    }
    if (req.query.search) {
      const q = String(req.query.search).trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
        { gstin: { $regex: q, $options: 'i' } },
      ];
    }
    const parties = await Party.find(filter).sort({ name: 1 }).lean();
    res.json({ parties });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('parties', 'create'), validateBody(partySchema), async (req, res, next) => {
  try {
    const data = req.validatedBody;
    const signedOpening =
      data.openingBalanceType === 'receivable' ? data.openingBalance : -data.openingBalance;

    const party = await Party.create({
      ...data,
      currentBalance: signedOpening,
    });

    await recordAudit({
      req,
      module: 'parties',
      action: 'create',
      entityId: party._id,
      summary: `Created ${party.partyType} party "${party.name}"`,
    });
    res.status(201).json({ party });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requirePermission('parties', 'edit'), ensureObjectId(), validateBody(partySchema), async (req, res, next) => {
  try {
    const existing = await Party.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Party not found' });

    const oldSignedOpening =
      existing.openingBalanceType === 'receivable' ? existing.openingBalance : -existing.openingBalance;
    const newSignedOpening =
      req.validatedBody.openingBalanceType === 'receivable'
        ? req.validatedBody.openingBalance
        : -req.validatedBody.openingBalance;
    const delta = newSignedOpening - oldSignedOpening;

    Object.assign(existing, req.validatedBody);
    existing.currentBalance = Math.round((existing.currentBalance + delta) * 100) / 100;
    await existing.save();

    await recordAudit({
      req,
      module: 'parties',
      action: 'edit',
      entityId: existing._id,
      summary: `Updated party "${existing.name}"`,
    });
    res.json({ party: existing });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/inline', requirePermission('parties', 'edit'), ensureObjectId(), validateBody(inlinePartySchema), async (req, res, next) => {
  try {
    const party = await Party.findByIdAndUpdate(req.params.id, req.validatedBody, { new: true });
    if (!party) return res.status(404).json({ message: 'Party not found' });
    await recordAudit({
      req,
      module: 'parties',
      action: 'inline_edit',
      entityId: party._id,
      summary: `Inline edited party "${party.name}"`,
      details: req.validatedBody,
    });
    res.json({ party });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('parties', 'delete'), ensureObjectId(), async (req, res, next) => {
  try {
    const hasVouchers = await Voucher.exists({ partyId: req.params.id, status: { $ne: 'cancelled' } });
    if (hasVouchers) {
      return res.status(400).json({ message: 'Cannot delete party with active vouchers. Mark inactive instead.' });
    }
    const party = await Party.findByIdAndDelete(req.params.id);
    if (!party) return res.status(404).json({ message: 'Party not found' });
    await recordAudit({
      req,
      module: 'parties',
      action: 'delete',
      entityId: party._id,
      summary: `Deleted party "${party.name}"`,
    });
    res.json({ message: 'Party deleted' });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/ledger', requirePermission('parties', 'view'), ensureObjectId(), async (req, res, next) => {
  try {
    const party = await Party.findById(req.params.id).lean();
    if (!party) return res.status(404).json({ message: 'Party not found' });

    const entries = await LedgerEntry.find({ partyId: party._id, isReversed: false })
      .sort({ date: 1, createdAt: 1 })
      .lean();

    let running = party.openingBalanceType === 'receivable' ? party.openingBalance : -party.openingBalance;
    const statement = entries.map((e) => {
      running = Math.round((running + e.debit - e.credit) * 100) / 100;
      return { ...e, runningBalance: running };
    });

    res.json({
      party,
      openingSigned: party.openingBalanceType === 'receivable' ? party.openingBalance : -party.openingBalance,
      closingBalance: running,
      statement,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
