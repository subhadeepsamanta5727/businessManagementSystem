import mongoose from 'mongoose';

const allocationSchema = new mongoose.Schema(
  {
    voucherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Voucher', required: true },
    voucherNo: { type: String, required: true },
    amountApplied: { type: Number, required: true, min: 0.01 },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    paymentType: { type: String, enum: ['payment_in', 'payment_out'], required: true, index: true },
    paymentNo: { type: String, required: true, unique: true, trim: true },
    date: { type: Date, required: true, index: true },
    partyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Party', required: true, index: true },
    partyName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    paymentMode: { type: String, enum: ['cash', 'bank', 'upi', 'cheque', 'card'], default: 'bank' },
    referenceNo: { type: String, default: '' },
    upiId: { type: String, default: '' },
    proofImageDataUrl: { type: String, default: '' },
    allocations: { type: [allocationSchema], default: [] },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['posted', 'cancelled'], default: 'posted' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Payment', paymentSchema);
