import express from 'express';
import { z } from 'zod';
import Warehouse from '../models/Warehouse.js';
import ItemStock from '../models/ItemStock.js';
import Item from '../models/Item.js';
import Voucher from '../models/Voucher.js';
import BusinessSettings from '../models/BusinessSettings.js';
import { authenticate, checkPeriodLock, requirePermission } from '../middleware/auth.js';
import { ensureObjectId, validateBody } from '../middleware/validate.js';
import { nextNumber } from '../services/counterService.js';
import { applyVoucherStock, ensureDefaultWarehouse } from '../services/stockService.js';
import { recordAudit } from '../services/auditService.js';

const router = express.Router();
router.use(authenticate);

const warehouseSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(20),
  address: z.string().max(300).optional().default(''),
  managerName: z.string().max(100).optional().default(''),
  phone: z.string().max(30).optional().default(''),
  isDefault: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

router.get('/', async (_req, res, next) => {
  try {
    await ensureDefaultWarehouse();
    const warehouses = await Warehouse.find().sort({ isDefault: -1, name: 1 }).lean();
    const stockAgg = await ItemStock.aggregate([
      { $group: { _id: '$warehouseId', totalUnits: { $sum: '$quantity' }, skuCount: { $sum: 1 } } },
    ]);
    const map = new Map(stockAgg.map((s) => [String(s._id), s]));
    const enriched = warehouses.map((w) => ({
      ...w,
      totalUnits: map.get(String(w._id))?.totalUnits || 0,
      skuCount: map.get(String(w._id))?.skuCount || 0,
    }));
    res.json({ warehouses: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('warehouses', 'create'), validateBody(warehouseSchema), async (req, res, next) => {
  try {
    if (req.validatedBody.isDefault) {
      await Warehouse.updateMany({}, { $set: { isDefault: false } });
    }
    const wh = await Warehouse.create(req.validatedBody);
    await recordAudit({
      req,
      module: 'warehouses',
      action: 'create',
      entityId: wh._id,
      summary: `Created warehouse "${wh.name}" (${wh.code})`,
    });
    res.status(201).json({ warehouse: wh });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requirePermission('warehouses', 'edit'), ensureObjectId(), validateBody(warehouseSchema), async (req, res, next) => {
  try {
    if (req.validatedBody.isDefault) {
      await Warehouse.updateMany({ _id: { $ne: req.params.id } }, { $set: { isDefault: false } });
    }
    const wh = await Warehouse.findByIdAndUpdate(req.params.id, req.validatedBody, { new: true });
    if (!wh) return res.status(404).json({ message: 'Warehouse not found' });
    await recordAudit({
      req,
      module: 'warehouses',
      action: 'edit',
      entityId: wh._id,
      summary: `Updated warehouse "${wh.name}"`,
    });
    res.json({ warehouse: wh });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('warehouses', 'delete'), ensureObjectId(), async (req, res, next) => {
  try {
    const wh = await Warehouse.findById(req.params.id);
    if (!wh) return res.status(404).json({ message: 'Warehouse not found' });
    if (wh.isDefault) return res.status(400).json({ message: 'Default warehouse cannot be deleted' });
    const hasStock = await ItemStock.exists({ warehouseId: wh._id, quantity: { $ne: 0 } });
    if (hasStock) return res.status(400).json({ message: 'Warehouse still holds stock. Transfer stock out first.' });
    await wh.deleteOne();
    res.json({ message: 'Warehouse deleted' });
  } catch (err) {
    next(err);
  }
});

const transferSchema = z.object({
  date: z.string(),
  fromWarehouseId: z.string().min(1),
  toWarehouseId: z.string().min(1),
  notes: z.string().max(400).optional().default(''),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1),
        qty: z.number().positive(),
      })
    )
    .min(1),
});

router.get('/transfers', requirePermission('warehouses', 'view'), async (_req, res, next) => {
  try {
    const transfers = await Voucher.find({ voucherType: 'transfer' })
      .populate('fromWarehouseId', 'name code')
      .populate('toWarehouseId', 'name code')
      .sort({ date: -1, createdAt: -1 })
      .lean();
    res.json({ transfers });
  } catch (err) {
    next(err);
  }
});

router.post('/transfers', requirePermission('warehouses', 'create'), validateBody(transferSchema), async (req, res, next) => {
  try {
    const { date, fromWarehouseId, toWarehouseId, notes, items } = req.validatedBody;
    if (fromWarehouseId === toWarehouseId) {
      return res.status(400).json({ message: 'Source and destination warehouses must be different' });
    }
    await checkPeriodLock(date);

    const biz = await BusinessSettings.findOne({ singletonKey: 'default' }).lean();
    const prefix = biz?.prefixes?.transfer || 'TRF-26-';
    const voucherNo = await nextNumber('transfer', prefix);

    const itemDocs = await Item.find({ _id: { $in: items.map((i) => i.itemId) } }).lean();
    const itemMap = new Map(itemDocs.map((d) => [String(d._id), d]));

    const lines = items.map((l) => {
      const item = itemMap.get(String(l.itemId));
      if (!item || item.itemType !== 'product') {
        throw new Error('Only physical product items can be transferred');
      }
      return {
        itemId: item._id,
        itemName: item.name,
        hsnSac: item.hsnSac || '',
        unit: item.primaryUnit,
        qty: l.qty,
        rate: item.purchasePrice || 0,
        lineTotal: Math.round(l.qty * (item.purchasePrice || 0) * 100) / 100,
      };
    });

    const voucher = await Voucher.create({
      voucherType: 'transfer',
      voucherNo,
      date: new Date(date),
      fromWarehouseId,
      toWarehouseId,
      items: lines,
      grandTotal: lines.reduce((a, b) => a + b.lineTotal, 0),
      paymentStatus: 'na',
      status: 'posted',
      notes,
      createdBy: req.user._id,
    });

    await applyVoucherStock(voucher, false, req.user._id);

    await recordAudit({
      req,
      module: 'warehouses',
      action: 'transfer',
      entityId: voucher._id,
      summary: `Transferred stock (${voucherNo})`,
    });

    res.status(201).json({ transfer: voucher });
  } catch (err) {
    next(err);
  }
});

export default router;
