import Warehouse from '../models/Warehouse.js';
import Item from '../models/Item.js';
import ItemStock from '../models/ItemStock.js';
import StockMovement from '../models/StockMovement.js';

export async function ensureDefaultWarehouse() {
  let wh = await Warehouse.findOne({ isDefault: true });
  if (!wh) {
    wh = await Warehouse.findOne({ isActive: true });
  }
  if (!wh) {
    wh = await Warehouse.create({
      name: 'Main Warehouse',
      code: 'MAIN',
      address: 'Primary Store / Godown',
      isDefault: true,
    });
  }
  return wh;
}

export async function adjustItemStock({
  itemId,
  warehouseId,
  quantityChange,
  movementType,
  rate = 0,
  date = new Date(),
  voucherId = null,
  voucherNo = '',
  notes = '',
  userId = null,
}) {
  const item = await Item.findById(itemId);
  if (!item || item.itemType === 'service') return null;

  const wh = warehouseId ? await Warehouse.findById(warehouseId) : await ensureDefaultWarehouse();
  const targetWhId = wh._id;

  const itemStock = await ItemStock.findOneAndUpdate(
    { itemId: item._id, warehouseId: targetWhId },
    { $inc: { quantity: quantityChange } },
    { new: true, upsert: true }
  );

  const updatedItem = await Item.findByIdAndUpdate(
    item._id,
    { $inc: { currentStock: quantityChange } },
    { new: true }
  );

  await StockMovement.create({
    date,
    itemId: item._id,
    warehouseId: targetWhId,
    movementType,
    quantityChange,
    balanceAfter: updatedItem.currentStock,
    rate,
    voucherId,
    voucherNo,
    notes,
    createdBy: userId,
  });

  return { itemStock, item: updatedItem };
}

export async function applyVoucherStock(voucher, reverse = false, userId = null) {
  if (voucher.voucherType === 'estimate' || voucher.status !== 'posted') return;

  const defaultWh = await ensureDefaultWarehouse();

  if (voucher.voucherType === 'transfer') {
    const sign = reverse ? -1 : 1;
    for (const line of voucher.items) {
      await adjustItemStock({
        itemId: line.itemId,
        warehouseId: voucher.fromWarehouseId || defaultWh._id,
        quantityChange: -line.qty * sign,
        movementType: reverse ? 'reversal' : 'transfer_out',
        rate: line.rate,
        date: voucher.date,
        voucherId: voucher._id,
        voucherNo: voucher.voucherNo,
        notes: `Transfer to warehouse`,
        userId,
      });
      await adjustItemStock({
        itemId: line.itemId,
        warehouseId: voucher.toWarehouseId || defaultWh._id,
        quantityChange: line.qty * sign,
        movementType: reverse ? 'reversal' : 'transfer_in',
        rate: line.rate,
        date: voucher.date,
        voucherId: voucher._id,
        voucherNo: voucher.voucherNo,
        notes: `Transfer from warehouse`,
        userId,
      });
    }
    return;
  }

  let direction = 0;
  if (voucher.voucherType === 'sales' || voucher.voucherType === 'debit_note') direction = -1;
  if (voucher.voucherType === 'purchase' || voucher.voucherType === 'credit_note') direction = 1;
  if (reverse) direction *= -1;

  for (const line of voucher.items) {
    const qtyInBase = Number(line.stockQty ?? line.qty);
    await adjustItemStock({
      itemId: line.itemId,
      warehouseId: line.warehouseId || defaultWh._id,
      quantityChange: direction * qtyInBase,
      movementType: reverse ? 'reversal' : voucher.voucherType,
      rate: line.rate,
      date: voucher.date,
      voucherId: voucher._id,
      voucherNo: voucher.voucherNo,
      notes: `${reverse ? 'Cancelled ' : ''}${voucher.voucherType} ${voucher.voucherNo}`,
      userId,
    });
  }
}
