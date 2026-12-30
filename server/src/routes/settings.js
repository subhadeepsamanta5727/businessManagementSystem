import express from 'express';
import { z } from 'zod';
import BusinessSettings from '../models/BusinessSettings.js';
import SiteSettings from '../models/SiteSettings.js';
import { DEFAULT_SIDEBAR_ITEMS, INDIAN_STATES } from '../config/constants.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a 6-digit hex color');
const safeImageDataUrl = z
  .string()
  .max(2_000_000)
  .refine((v) => v === '' || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(v), 'Only PNG/JPG/WEBP base64 images allowed');
const safeFaviconDataUrl = z
  .string()
  .max(1_000_000)
  .refine(
    (v) => v === '' || /^data:image\/(png|jpeg|jpg|webp|x-icon|vnd\.microsoft\.icon);base64,/i.test(v),
    'Only PNG/JPG/WEBP/ICO base64 icons allowed'
  );

async function getOrCreateBusinessSettings() {
  let doc = await BusinessSettings.findOne({ singletonKey: 'default' });
  if (!doc) doc = await BusinessSettings.create({ singletonKey: 'default' });
  return doc;
}

function toPublicBusiness(biz) {
  return {
    companyName: biz.companyName,
    businessType: biz.businessType || 'pvt_ltd',
    currencySymbol: biz.currencySymbol,
    enableGst: biz.enableGst,
    enableDuplicateCopy: biz.enableDuplicateCopy !== false,
    enableMultiWarehouse: biz.enableMultiWarehouse,
    enableTaxCenter: biz.enableTaxCenter !== false,
    stateCode: biz.stateCode,
    stateName: biz.stateName,
  };
}

function normalizeSidebarSettings(items = []) {
  const legacyIds = new Set(['business-settings', 'site-settings', 'rbac']);
  let changed = false;
  let addedUnified = false;
  let hasTaxItem = false;
  const out = [];
  for (const item of items) {
    if (item.id === 'tax') {
      hasTaxItem = true;
      out.push(item);
    } else if (item.id === 'settings' || legacyIds.has(item.id)) {
      if (legacyIds.has(item.id)) changed = true;
      if (!addedUnified) {
        addedUnified = true;
        out.push(
          item.id === 'settings'
            ? item
            : {
                id: 'settings',
                label: 'Settings',
                path: '/settings',
                icon: 'Settings',
                group: item.group || 'Administration',
                permissionModule: 'settings',
                visible: true,
                order: item.order ?? 17,
                requiresMultiWarehouse: false,
                requiresTaxCenter: false,
              }
        );
      }
    } else {
      out.push(item);
    }
  }
  if (!hasTaxItem) {
    changed = true;
    const settingsIdx = out.findIndex((i) => i.id === 'settings');
    const taxEntry = {
      id: 'tax',
      label: 'Tax Overview',
      path: '/tax',
      icon: 'Landmark',
      group: 'Reports',
      permissionModule: 'reports',
      visible: true,
      order: 16,
      requiresMultiWarehouse: false,
      requiresTaxCenter: true,
    };
    if (settingsIdx >= 0) out.splice(settingsIdx, 0, taxEntry);
    else out.push(taxEntry);
  }
  return { items: out, changed };
}

async function getOrCreateSiteSettings() {
  let doc = await SiteSettings.findOne({ singletonKey: 'default' });
  if (!doc) doc = await SiteSettings.create({ singletonKey: 'default', sidebarItems: DEFAULT_SIDEBAR_ITEMS });
  const { items, changed } = normalizeSidebarSettings(doc.sidebarItems || []);
  if (changed) {
    doc.sidebarItems = items;
    await doc.save();
  }
  return doc;
}

router.get('/public', async (_req, res, next) => {
  try {
    const [site, biz] = await Promise.all([getOrCreateSiteSettings(), getOrCreateBusinessSettings()]);
    res.json({
      siteSettings: site,
      publicBusiness: toPublicBusiness(biz),
      states: INDIAN_STATES,
    });
  } catch (err) {
    next(err);
  }
});

router.use(authenticate);

router.get('/business', async (_req, res, next) => {
  try {
    const businessSettings = await getOrCreateBusinessSettings();
    res.json({ businessSettings, states: INDIAN_STATES });
  } catch (err) {
    next(err);
  }
});

const businessSchema = z.object({
  companyName: z.string().min(1).max(140),
  tradeName: z.string().max(140).optional().default(''),
  businessType: z.enum(['proprietorship', 'partnership', 'llp', 'pvt_ltd', 'public_ltd', 'opc', 'other']).optional().default('pvt_ltd'),
  tagline: z.string().max(140).optional().default(''),
  gstin: z.string().max(20).optional().default(''),
  pan: z.string().max(20).optional().default(''),
  cin: z.string().max(30).optional().default(''),
  stateCode: z.string().min(1).max(5),
  stateName: z.string().min(1).max(80),
  address: z.string().max(400).optional().default(''),
  phone: z.string().max(40).optional().default(''),
  email: z.string().max(120).optional().default(''),
  website: z.string().max(140).optional().default(''),
  financialYearStart: z.string().optional(),
  financialYearEnd: z.string().optional(),
  lockBeforeDate: z.string().nullable().optional(),
  currencyCode: z.string().max(10).optional().default('INR'),
  currencySymbol: z.string().max(5).optional().default('₹'),
  enableGst: z.boolean().optional().default(true),
  defaultTaxMode: z.enum(['exclusive', 'inclusive']).optional().default('exclusive'),
  enableAutoRoundOff: z.boolean().optional().default(true),
  enableDuplicateCopy: z.boolean().optional().default(true),
  enableMultiWarehouse: z.boolean().optional().default(false),
  enableTaxCenter: z.boolean().optional().default(true),
  enableMakerChecker: z.boolean().optional().default(false),
  approvalThresholdAmount: z.number().min(0).optional().default(100000),
  prefixes: z
    .object({
      sales: z.string().max(20),
      estimate: z.string().max(20),
      creditNote: z.string().max(20),
      purchase: z.string().max(20),
      debitNote: z.string().max(20),
      paymentIn: z.string().max(20),
      paymentOut: z.string().max(20),
      expense: z.string().max(20),
      transfer: z.string().max(20),
      salary: z.string().max(20),
    })
    .optional(),
  logoDataUrl: safeImageDataUrl.optional(),
  signatureDataUrl: safeImageDataUrl.optional(),
  stampDataUrl: safeImageDataUrl.optional(),
  bankAccounts: z
    .array(
      z.object({
        bankName: z.string().min(1),
        accountHolder: z.string().optional().default(''),
        accountNumber: z.string().min(1),
        ifsc: z.string().optional().default(''),
        branch: z.string().optional().default(''),
        upiId: z.string().optional().default(''),
        isDefault: z.boolean().optional().default(false),
      })
    )
    .optional(),
  defaultTerms: z.string().max(2000).optional(),
});

router.put('/business', requirePermission('businessSettings', 'edit'), validateBody(businessSchema), async (req, res, next) => {
  try {
    const doc = await getOrCreateBusinessSettings();
    const payload = { ...req.validatedBody };
    if (payload.lockBeforeDate === '') payload.lockBeforeDate = null;
    Object.assign(doc, payload);
    await doc.save();

    await recordAudit({
      req,
      module: 'businessSettings',
      action: 'edit',
      entityId: doc._id,
      summary: `Updated business settings (${doc.companyName})`,
    });

    res.json({ businessSettings: doc });
  } catch (err) {
    next(err);
  }
});

function registerBusinessFlagToggle(path, fieldKey, label) {
  router.patch(
    path,
    requirePermission('businessSettings', 'edit'),
    validateBody(z.object({ enabled: z.boolean() })),
    async (req, res, next) => {
      try {
        const doc = await getOrCreateBusinessSettings();
        doc[fieldKey] = req.validatedBody.enabled;
        await doc.save();

        await recordAudit({
          req,
          module: 'businessSettings',
          action: 'edit',
          entityId: doc._id,
          summary: `${doc[fieldKey] ? 'Enabled' : 'Disabled'} ${label}`,
        });

        res.json({
          [fieldKey]: doc[fieldKey],
          publicBusiness: toPublicBusiness(doc),
        });
      } catch (err) {
        next(err);
      }
    }
  );
}

registerBusinessFlagToggle('/business/multi-warehouse', 'enableMultiWarehouse', 'Multi-Warehouse mode');
registerBusinessFlagToggle('/business/tax-center', 'enableTaxCenter', 'Tax Overview module');
registerBusinessFlagToggle('/business/gst', 'enableGst', 'Indian GST Engine');

router.get('/site', async (_req, res, next) => {
  try {
    const siteSettings = await getOrCreateSiteSettings();
    res.json({ siteSettings });
  } catch (err) {
    next(err);
  }
});

const siteSchema = z.object({
  appName: z.string().min(1).max(60),
  appSubtitle: z.string().max(80).optional().default(''),
  logoDataUrl: safeImageDataUrl.optional().default(''),
  faviconDataUrl: safeFaviconDataUrl.optional().default(''),
  colorMode: z.enum(['system', 'light', 'dark']).default('light'),
  theme: z.object({
    primaryColor: hexColor,
    secondaryColor: hexColor,
    accentColor: hexColor,
    sidebarBg: hexColor,
    sidebarText: hexColor,
    headerBg: hexColor,
    surfaceBg: hexColor,
    borderRadius: z.enum(['sharp', 'rounded', 'pill']),
    tableDensity: z.enum(['compact', 'normal', 'comfortable']),
    fontFamily: z.enum(['Inter', 'Plus Jakarta Sans', 'Roboto', 'JetBrains Mono']),
  }),
  sidebarItems: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1).max(60),
        path: z.string().min(1),
        icon: z.string().min(1),
        group: z.string().min(1).max(40),
        permissionModule: z.string().min(1),
        visible: z.boolean(),
        order: z.number(),
        requiresMultiWarehouse: z.boolean().optional().default(false),
        requiresTaxCenter: z.boolean().optional().default(false),
      })
    )
    .min(1),
});

router.put('/site', requirePermission('siteSettings', 'edit'), validateBody(siteSchema), async (req, res, next) => {
  try {
    const doc = await getOrCreateSiteSettings();
    const nextBody = { ...req.validatedBody };
    if (Array.isArray(nextBody.sidebarItems)) {
      nextBody.sidebarItems = normalizeSidebarSettings(nextBody.sidebarItems).items;
    }
    Object.assign(doc, nextBody);
    await doc.save();

    await recordAudit({
      req,
      module: 'siteSettings',
      action: 'edit',
      entityId: doc._id,
      summary: `Updated site theme & navigation settings (${doc.appName})`,
    });

    res.json({ siteSettings: doc });
  } catch (err) {
    next(err);
  }
});

router.post('/site/reset', requirePermission('siteSettings', 'edit'), async (req, res, next) => {
  try {
    await SiteSettings.deleteOne({ singletonKey: 'default' });
    const siteSettings = await getOrCreateSiteSettings();
    await recordAudit({
      req,
      module: 'siteSettings',
      action: 'reset',
      entityId: siteSettings._id,
      summary: 'Reset site settings to defaults',
    });
    res.json({ siteSettings });
  } catch (err) {
    next(err);
  }
});

export default router;
