import mongoose from 'mongoose';

const partySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    partyType: { type: String, enum: ['customer', 'supplier', 'both'], required: true, default: 'customer' },
    gstRegistrationType: {
      type: String,
      enum: ['regular', 'composition', 'unregistered', 'consumer'],
      default: 'unregistered',
    },
    gstin: { type: String, trim: true, uppercase: true, default: '' },
    pan: { type: String, trim: true, uppercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    billingAddress: { type: String, trim: true, default: '' },
    shippingAddress: { type: String, trim: true, default: '' },
    stateCode: { type: String, default: '27' },
    stateName: { type: String, default: 'Maharashtra' },
    creditLimit: { type: Number, default: 0, min: 0 },
    creditDays: { type: Number, default: 0, min: 0 },
    openingBalance: { type: Number, default: 0, min: 0 },
    openingBalanceType: { type: String, enum: ['receivable', 'payable'], default: 'receivable' },
    currentBalance: { type: Number, default: 0 }, // positive = receivable (Dr), negative = payable (Cr)
    notes: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

partySchema.index({ name: 1, partyType: 1 });

export default mongoose.model('Party', partySchema);
