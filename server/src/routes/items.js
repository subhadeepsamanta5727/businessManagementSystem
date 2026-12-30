import express from 'express';
import { z } from 'zod';
import Item from '../models/Item.js';
import ItemCategory from '../models/ItemCategory.js';
import ItemStock from '../models/ItemStock.js';
import StockMovement from '../models/StockMovement.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { ensureObjectId, validateBody } from '../middleware/validate.js';
import { adjustItemStock, ensureDefaultWarehouse } from '../services/stockService.js';
import { UNIT_CONVERSION_MODE } from '../config/constants.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();
router.use(authenticate);

const itemSchema = z.object({
  name: z.string().min(1).max(140),
  sku: z.string().max(40).optional().default(''),
  barcode: z.string().max(60).optional().default(''),
  itemType: z.enum(['product', 'service']).default('product'),
  category: z.string().max(60).optional().default('General'),
  hsnSac: z.string().max(20).optional().default(''),
  primaryUnit: z.string().max(20).default('PCS'),
  secondaryUnit: z.string().max(20).optional().default(''),
  conversionRate: z.number().min(1).optional().default(1),
  conversionType: z.enum(['base_to_sec', 'sec_to_base']).optional().default(UNIT_CONVERSION_MODE),
  salePrice: z.number().min(0).default(0),
  purchasePrice: z.number().min(0).default(0),
  mrp: z.number().min(0).default(0),
  gstRate: z.number().min(0).max(28).default(18),
  taxInclusive: z.boolean().optional().default(false),
  openingStock: z.number().min(0).optional().default(0),
  lowStockThreshold: z.number().min(0).optional().default(5),
  description: z.string().max(500).optional().default(''),
  isActive: z.boolean().optional().default(true),
  warehouseId: z.string().optional(),
});

const inlineItemSchema = z
  .object({
    primaryUnit: z.string().min(1).max(20).optional(),
    secondaryUnit: z.string().max(20).optional(),
    conversionRate: z.number().min(1).optional(),
    conversionType: z.enum(['base_to_sec', 'sec_to_base']).optional(),
    salePrice: z.number().min(0).optional(),
    purchasePrice: z.number().min(0).optional(),
    mrp: z.number().min(0).optional(),
    gstRate: z.number().min(0).max(28).optional(),
    taxInclusive: z.boolean().optional(),
    lowStockThreshold: z.number().min(0).optional(),
    category: z.string().max(60).optional(),
    hsnSac: z.string().max(20).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

router.get('/categories', requirePermission('items', 'view'), async (_req, res, next) => {
  try {
    const [catDocs, usedNames] = await Promise.all([
      ItemCategory.find().sort({ name: 1 }).lean(),
      Item.distinct('category'),
    ]);
    const map = new Map();
    for (const c of catDocs) map.set(c.name.toLowerCase(), { _id: c._id, name: c.name, isStored: true });
    for (const name of usedNames) {
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), { _id: null, name, isStored: false });
      }
    }
    if (!map.has('general')) map.set('general', { _id: null, name: 'General', isStored: false });
    const categories = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/categories',
  requirePermission('items', 'create'),
  validateBody(z.object({ name: z.string().min(1).max(60) })),
  async (req, res, next) => {
    try {
      const cleanName = req.validatedBody.name.trim();
      const existing = await ItemCategory.findOne({ name: { $regex: `^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } });
      if (existing) return res.status(200).json({ category: existing });
      const category = await ItemCategory.create({ name: cleanName });
      await recordAudit({
        req,
        module: 'items',
        action: 'create_category',
        entityId: category._id,
        summary: `Created item category "${category.name}"`,
      });
      res.status(201).json({ category });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/', requirePermission('items', 'view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.category) filter.category = req.query.category;
    if (req.query.search) {
      const q = String(req.query.search).trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { sku: { $regex: q, $options: 'i' } },
        { hsnSac: { $regex: q, $options: 'i' } },
      ];
    }
    const [items, stocks] = await Promise.all([
      Item.find(filter).sort({ name: 1 }).lean(),
      ItemStock.find().populate('warehouseId', 'name code').lean(),
    ]);

    const stockByItem = new Map();
    for (const st of stocks) {
      const key = String(st.itemId);
      if (!stockByItem.has(key)) stockByItem.set(key, []);
      stockByItem.get(key).push({
        warehouseId: st.warehouseId?._id,
        warehouseName: st.warehouseId?.name || 'Main',
        warehouseCode: st.warehouseId?.code || 'MAIN',
        quantity: st.quantity,
      });
    }

    const enriched = items.map((item) => ({
      ...item,
      conversionType: UNIT_CONVERSION_MODE,
      warehouseStocks: stockByItem.get(String(item._id)) || [],
      isLowStock: item.itemType === 'product' && item.currentStock <= item.lowStockThreshold,
    }));

    res.json({ items: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('items', 'create'), validateBody(itemSchema), async (req, res, next) => {
  try {
    const { openingStock, warehouseId, ...rest } = req.validatedBody;
    const item = await Item.create({
      ...rest,
      openingStock: rest.itemType === 'product' ? openingStock : 0,
      currentStock: 0,
    });

    if (item.itemType === 'product' && openingStock > 0) {
      const defaultWh = await ensureDefaultWarehouse();
      await adjustItemStock({
        itemId: item._id,
        warehouseId: warehouseId || defaultWh._id,
        quantityChange: openingStock,
        movementType: 'opening',
        rate: item.purchasePrice,
        notes: 'Opening stock',
        userId: req.user._id,
      });
    }

    const fresh = await Item.findById(item._id).lean();
    await recordAudit({
      req,
      module: 'items',
      action: 'create',
      entityId: item._id,
      summary: `Created item "${item.name}"`,
    });
    res.status(201).json({ item: fresh });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requirePermission('items', 'edit'), ensureObjectId(), validateBody(itemSchema), async (req, res, next) => {
  try {
    const { openingStock: _ignored, warehouseId: _wh, ...rest } = req.validatedBody;
    const item = await Item.findByIdAndUpdate(req.params.id, rest, { new: true });
    if (!item) return res.status(404).json({ message: 'Item not found' });
    await recordAudit({
      req,
      module: 'items',
      action: 'edit',
      entityId: item._id,
      summary: `Updated item "${item.name}"`,
    });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/inline', requirePermission('items', 'edit'), ensureObjectId(), validateBody(inlineItemSchema), async (req, res, next) => {
  try {
    const update = { ...req.validatedBody };
    if (update.primaryUnit !== undefined) update.primaryUnit = update.primaryUnit.trim().toUpperCase();
    if (update.secondaryUnit !== undefined) update.secondaryUnit = update.secondaryUnit.trim().toUpperCase();
    const item = await Item.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!item) return res.status(404).json({ message: 'Item not found' });
    await recordAudit({
      req,
      module: 'items',
      action: 'inline_edit',
      entityId: item._id,
      summary: `Inline updated item "${item.name}"`,
      details: req.validatedBody,
    });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

const adjustSchema = z.object({
  type: z.enum(['adjustment_in', 'adjustment_out']),
  quantity: z.number().positive(),
  warehouseId: z.string().optional(),
  rate: z.number().min(0).optional().default(0),
  notes: z.string().max(300).optional().default('Manual stock adjustment'),
});

router.post('/:id/adjust-stock', requirePermission('items', 'edit'), ensureObjectId(), validateBody(adjustSchema), async (req, res, next) => {
  try {
    const { type, quantity, warehouseId, rate, notes } = req.validatedBody;
    const signed = type === 'adjustment_in' ? quantity : -quantity;
    const result = await adjustItemStock({
      itemId: req.params.id,
      warehouseId,
      quantityChange: signed,
      movementType: type,
      rate,
      notes,
      userId: req.user._id,
    });
    if (!result) return res.status(400).json({ message: 'Item not found or is a service item' });

    await recordAudit({
      req,
      module: 'items',
      action: 'adjust_stock',
      entityId: req.params.id,
      summary: `Stock ${type === 'adjustment_in' ? '+' : '-'}${quantity} on ${result.item.name}`,
    });
    res.json({ item: result.item });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/movements', requirePermission('items', 'view'), ensureObjectId(), async (req, res, next) => {
  try {
    const movements = await StockMovement.find({ itemId: req.params.id })
      .populate('warehouseId', 'name code')
      .sort({ date: -1, createdAt: -1 })
      .limit(200)
      .lean();
    res.json({ movements });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('items', 'delete'), ensureObjectId(), async (req, res, next) => {
  try {
    const hasMovements = await StockMovement.exists({ itemId: req.params.id });
    if (hasMovements) {
      return res.status(400).json({ message: 'Cannot delete item with stock history. Mark inactive instead.' });
    }
    const item = await Item.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    res.json({ message: 'Item deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
