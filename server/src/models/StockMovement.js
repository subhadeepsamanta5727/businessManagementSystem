import mongoose from 'mongoose';

const stockMovementSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true, index: true },
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true, index: true },
    warehouseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    movementType: {
      type: String,
      enum: ['opening', 'purchase', 'sales', 'credit_note', 'debit_note', 'adjustment_in', 'adjustment_out', 'transfer_in', 'transfer_out', 'reversal'],
      required: true,
    },
    quantityChange: { type: Number, required: true }, // + for inward, - for outward
    balanceAfter: { type: Number, required: true },
    rate: { type: Number, default: 0 },
    voucherId: { type: mongoose.Schema.Types.ObjectId, default: null },
    voucherNo: { type: String, default: '' },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

stockMovementSchema.index({ itemId: 1, warehouseId: 1, date: -1 });

export default mongoose.model('StockMovement', stockMovementSchema);
