import mongoose from 'mongoose';

const itemStockSchema = new mongoose.Schema(
  {
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
    warehouseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    quantity: { type: Number, default: 0 },
  },
  { timestamps: true }
);

itemStockSchema.index({ itemId: 1, warehouseId: 1 }, { unique: true });

export default mongoose.model('ItemStock', itemStockSchema);
