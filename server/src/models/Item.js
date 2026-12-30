import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    sku: { type: String, trim: true, uppercase: true, default: '' },
    barcode: { type: String, trim: true, default: '' },
    itemType: { type: String, enum: ['product', 'service'], default: 'product' },
    category: { type: String, trim: true, default: 'General' },
    hsnSac: { type: String, trim: true, default: '' },
    primaryUnit: { type: String, trim: true, default: 'PCS' },
    secondaryUnit: { type: String, trim: true, default: '' },
    conversionRate: { type: Number, default: 1, min: 1 },
    conversionType: { type: String, enum: ['base_to_sec', 'sec_to_base'], default: 'sec_to_base' },
    salePrice: { type: Number, default: 0, min: 0 },
    purchasePrice: { type: Number, default: 0, min: 0 },
    mrp: { type: Number, default: 0, min: 0 },
    gstRate: { type: Number, default: 18, min: 0, max: 28 },
    taxInclusive: { type: Boolean, default: false },
    openingStock: { type: Number, default: 0 },
    currentStock: { type: Number, default: 0 },
    lowStockThreshold: { type: Number, default: 5, min: 0 },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

itemSchema.index({ name: 1, category: 1 });
itemSchema.index({ sku: 1 });

export default mongoose.model('Item', itemSchema);
