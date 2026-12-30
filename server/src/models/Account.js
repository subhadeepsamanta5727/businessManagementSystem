import mongoose from 'mongoose';

const accountSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    group: { type: String, required: true, trim: true },
    nature: { type: String, enum: ['Asset', 'Liability', 'Equity', 'Income', 'Expense'], required: true },
    openingBalance: { type: Number, default: 0 },
    openingBalanceType: { type: String, enum: ['Dr', 'Cr'], default: 'Dr' },
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('Account', accountSchema);
