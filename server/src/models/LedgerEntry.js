import mongoose from 'mongoose';

const ledgerEntrySchema = new mongoose.Schema(
  {
    date: { type: Date, required: true, index: true },
    voucherType: {
      type: String,
      enum: ['sales', 'credit_note', 'purchase', 'debit_note', 'expense', 'payment_in', 'payment_out', 'salary', 'journal', 'opening'],
      required: true,
    },
    voucherId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    voucherNo: { type: String, required: true, trim: true },
    accountCode: { type: String, required: true, index: true },
    accountName: { type: String, required: true },
    partyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Party', default: null, index: true },
    debit: { type: Number, default: 0, min: 0 },
    credit: { type: Number, default: 0, min: 0 },
    narration: { type: String, default: '' },
    isReversed: { type: Boolean, default: false, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

ledgerEntrySchema.index({ accountCode: 1, date: 1 });
ledgerEntrySchema.index({ partyId: 1, date: 1 });

export default mongoose.model('LedgerEntry', ledgerEntrySchema);
