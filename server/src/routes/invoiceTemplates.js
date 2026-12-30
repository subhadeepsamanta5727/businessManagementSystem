import express from 'express';
import { z } from 'zod';
import InvoiceTemplate from '../models/InvoiceTemplate.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { ensureObjectId, validateBody } from '../middleware/validate.js';
import { recordAudit } from '../services/auditService.js';

import { STARTER_INVOICE_TEMPLATES } from '../config/invoicePresets.js';

const router = express.Router();
router.use(authenticate);

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

const templateSchema = z.object({
  name: z.string().min(2).max(80),
  voucherTypes: z.array(z.enum(['sales', 'estimate', 'credit_note', 'purchase', 'debit_note', 'transfer'])).default(['sales']),
  isDefaultFor: z.array(z.enum(['sales', 'estimate', 'credit_note', 'purchase', 'debit_note', 'transfer'])).default([]),
  presetStyle: z.enum(['tally_boxed', 'modern_minimal', 'corporate_accent', 'compact_gst', 'executive_dark', 'elegant_serif', 'retail_stripe']).default('tally_boxed'),
  paperSize: z.enum(['A4', 'A5', 'THERMAL_80']).default('A4'),
  itemsPerPage: z.number().int().min(0).max(60).optional().default(0),
  copyLabels: z.array(z.string().max(60)).min(1).default(['ORIGINAL FOR RECIPIENT']),
  marginsMm: z.object({
    top: z.number().min(2).max(30),
    right: z.number().min(2).max(30),
    bottom: z.number().min(2).max(30),
    left: z.number().min(2).max(30),
  }),
  typography: z.object({
    fontFamily: z.string().min(1),
    fontSizePt: z.number().min(7).max(15),
  }),
  colors: z.object({
    primary: hexColor,
    accent: hexColor,
    tableHeaderBg: hexColor,
    tableHeaderText: hexColor,
    borderColor: hexColor,
    zebraStriping: z.boolean(),
  }),
  branding: z.object({
    showLogo: z.boolean(),
    logoPosition: z.enum(['left', 'center', 'right']),
    logoSizePx: z.number().min(24).max(140),
    headerBgStyle: z.enum(['solid', 'tint', 'bordered']),
    watermarkText: z.string().max(40).default(''),
    watermarkOpacity: z.number().min(0).max(0.4),
  }),
  headerFields: z.object({
    documentTitle: z.string().min(1).max(60),
    showTradeName: z.boolean(),
    showGstin: z.boolean(),
    showPan: z.boolean(),
    showAddress: z.boolean(),
    showPhone: z.boolean(),
    showEmail: z.boolean(),
    showWebsite: z.boolean(),
    showDueDate: z.boolean(),
    showPoNumber: z.boolean(),
    showEwayBill: z.boolean(),
    showVehicleNo: z.boolean(),
    showPlaceOfSupply: z.boolean(),
  }),
  partyFields: z.object({
    showBillTo: z.boolean(),
    showShipTo: z.boolean(),
    showPartyGstin: z.boolean(),
    showPartyPhone: z.boolean(),
    showPartyBalance: z.boolean(),
  }),
  columns: z.array(
    z.object({
      key: z.string(),
      label: z.string().min(1).max(40),
      visible: z.boolean(),
      align: z.enum(['left', 'center', 'right']),
      width: z.string().default('auto'),
      order: z.number(),
    })
  ),
  footerFields: z.object({
    showHsnSummary: z.boolean(),
    showAmountInWords: z.boolean(),
    showRoundOff: z.boolean(),
    showReceivedBalance: z.boolean(),
    showBankDetails: z.boolean(),
    showUpiQr: z.boolean(),
    showTerms: z.boolean(),
    customTerms: z.string().max(2000).default(''),
    showDeclaration: z.boolean(),
    declarationText: z.string().max(600).default(''),
    showSignature: z.boolean(),
    showStamp: z.boolean(),
    signatureSizePx: z.number().min(20).max(140).optional().default(44),
    stampSizePx: z.number().min(20).max(140).optional().default(48),
    signatoryPosition: z.enum(['left', 'center', 'right']).optional().default('right'),
    stampLayout: z.enum(['stamp_left', 'sig_left', 'overlap']).optional().default('stamp_left'),
    signatureOffsetX: z.number().min(-80).max(80).optional().default(0),
    signatureOffsetY: z.number().min(-50).max(50).optional().default(0),
    stampOffsetX: z.number().min(-80).max(80).optional().default(0),
    stampOffsetY: z.number().min(-50).max(50).optional().default(0),
    signatoryLabel: z.string().max(60).default('Authorized Signatory'),
  }),
  extraFields: z
    .array(
      z.object({
        label: z.string().min(1).max(50),
        value: z.string().max(120).default(''),
        position: z.enum(['header', 'footer']),
      })
    )
    .default([]),
});

router.get('/', async (_req, res, next) => {
  try {
    let templates = await InvoiceTemplate.find().sort({ createdAt: 1 }).lean();
    if (templates.length === 0) {
      await InvoiceTemplate.insertMany(STARTER_INVOICE_TEMPLATES);
      templates = await InvoiceTemplate.find().sort({ createdAt: 1 }).lean();
    }
    res.json({ templates });
  } catch (err) {
    next(err);
  }
});

router.post('/restore-presets', requirePermission('invoiceDesign', 'create'), async (req, res, next) => {
  try {
    const existing = await InvoiceTemplate.find().select('name').lean();
    const existingNames = new Set(existing.map((t) => t.name.trim().toLowerCase()));
    const toInsert = STARTER_INVOICE_TEMPLATES.filter((t) => !existingNames.has(t.name.trim().toLowerCase()));
    if (toInsert.length > 0) {
      await InvoiceTemplate.insertMany(toInsert);
      await recordAudit({
        req,
        module: 'invoiceDesign',
        action: 'create',
        summary: `Restored ${toInsert.length} starter invoice template designs`,
      });
    }
    const templates = await InvoiceTemplate.find().sort({ createdAt: 1 }).lean();
    res.json({ templates, addedCount: toInsert.length });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('invoiceDesign', 'create'), validateBody(templateSchema), async (req, res, next) => {
  try {
    const data = req.validatedBody;
    if (data.isDefaultFor.length > 0) {
      await InvoiceTemplate.updateMany({}, { $pull: { isDefaultFor: { $in: data.isDefaultFor } } });
    }
    const template = await InvoiceTemplate.create(data);
    await recordAudit({
      req,
      module: 'invoiceDesign',
      action: 'create',
      entityId: template._id,
      summary: `Created A4 invoice template "${template.name}"`,
    });
    res.status(201).json({ template });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requirePermission('invoiceDesign', 'edit'), ensureObjectId(), validateBody(templateSchema), async (req, res, next) => {
  try {
    const data = req.validatedBody;
    if (data.isDefaultFor.length > 0) {
      await InvoiceTemplate.updateMany({ _id: { $ne: req.params.id } }, { $pull: { isDefaultFor: { $in: data.isDefaultFor } } });
    }
    const template = await InvoiceTemplate.findByIdAndUpdate(req.params.id, data, { new: true });
    if (!template) return res.status(404).json({ message: 'Template not found' });

    await recordAudit({
      req,
      module: 'invoiceDesign',
      action: 'edit',
      entityId: template._id,
      summary: `Updated A4 invoice template "${template.name}"`,
    });
    res.json({ template });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('invoiceDesign', 'delete'), ensureObjectId(), async (req, res, next) => {
  try {
    const count = await InvoiceTemplate.countDocuments();
    if (count <= 1) {
      return res.status(400).json({ message: 'At least one invoice template must remain' });
    }
    const template = await InvoiceTemplate.findByIdAndDelete(req.params.id);
    if (!template) return res.status(404).json({ message: 'Template not found' });
    await recordAudit({
      req,
      module: 'invoiceDesign',
      action: 'delete',
      entityId: template._id,
      summary: `Deleted invoice template "${template.name}"`,
    });
    res.json({ message: 'Template deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
