import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
    expenseNo: { type: String, required: true, unique: true, trim: true },
    date: { type: Date, required: true, index: true },
    category: {
      type: String,
      required: true,
      trim: true,
      default: 'Office & Admin',
    },
    vendorName: { type: String, trim: true, default: '' },
    partyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Party', default: null },
    paymentMode: { type: String, enum: ['cash', 'bank', 'upi', 'card'], default: 'cash' },
    amount: { type: Number, required: true, min: 0 },
    gstApplicable: { type: Boolean, default: false },
    gstRate: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    referenceNo: { type: String, default: '' },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['posted', 'pending_approval', 'cancelled'], default: 'posted' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Expense', expenseSchema);
