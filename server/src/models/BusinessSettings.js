import mongoose from 'mongoose';

const bankAccountSchema = new mongoose.Schema(
  {
    bankName: { type: String, required: true, trim: true },
    accountHolder: { type: String, trim: true, default: '' },
    accountNumber: { type: String, required: true, trim: true },
    ifsc: { type: String, trim: true, default: '' },
    branch: { type: String, trim: true, default: '' },
    upiId: { type: String, trim: true, default: '' },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const businessSettingsSchema = new mongoose.Schema(
  {
    singletonKey: { type: String, default: 'default', unique: true },
    companyName: { type: String, default: 'My Business Pvt. Ltd.', trim: true },
    tradeName: { type: String, default: 'My Business', trim: true },
    businessType: {
      type: String,
      enum: ['proprietorship', 'partnership', 'llp', 'pvt_ltd', 'public_ltd', 'opc', 'other'],
      default: 'pvt_ltd',
    },
    tagline: { type: String, default: 'GST Registered Business', trim: true },
    gstin: { type: String, default: '27AABCU9603R1ZM', trim: true, uppercase: true },
    pan: { type: String, default: 'AABCU9603R', trim: true, uppercase: true },
    cin: { type: String, default: '', trim: true },
    stateCode: { type: String, default: '27' },
    stateName: { type: String, default: 'Maharashtra' },
    address: { type: String, default: '101 Business Park, MG Road, Mumbai - 400001' },
    phone: { type: String, default: '+91 98765 43210' },
    email: { type: String, default: 'billing@mybusiness.in' },
    website: { type: String, default: 'https://mybusiness.in' },
    financialYearStart: { type: String, default: '2026-04-01' },
    financialYearEnd: { type: String, default: '2027-03-31' },
    lockBeforeDate: { type: Date, default: null },
    currencyCode: { type: String, default: 'INR' },
    currencySymbol: { type: String, default: '₹' },
    enableGst: { type: Boolean, default: true },
    defaultTaxMode: { type: String, enum: ['exclusive', 'inclusive'], default: 'exclusive' },
    enableAutoRoundOff: { type: Boolean, default: true },
    enableDuplicateCopy: { type: Boolean, default: true },
    enableMultiWarehouse: { type: Boolean, default: false },
    enableTaxCenter: { type: Boolean, default: true },
    enableMakerChecker: { type: Boolean, default: false },
    approvalThresholdAmount: { type: Number, default: 100000 },
    prefixes: {
      sales: { type: String, default: 'INV-26-' },
      estimate: { type: String, default: 'EST-26-' },
      creditNote: { type: String, default: 'CN-26-' },
      purchase: { type: String, default: 'PUR-26-' },
      debitNote: { type: String, default: 'DN-26-' },
      paymentIn: { type: String, default: 'RCPT-26-' },
      paymentOut: { type: String, default: 'PAY-26-' },
      expense: { type: String, default: 'EXP-26-' },
      transfer: { type: String, default: 'TRF-26-' },
      salary: { type: String, default: 'SAL-26-' },
    },
    logoDataUrl: { type: String, default: '' },
    signatureDataUrl: { type: String, default: '' },
    stampDataUrl: { type: String, default: '' },
    bankAccounts: { type: [bankAccountSchema], default: [] },
    defaultTerms: {
      type: String,
      default: '1. Goods once sold will not be taken back.\n2. Interest @18% p.a. will be charged if payment is not made within due date.\n3. Subject to local jurisdiction only.',
    },
  },
  { timestamps: true }
);

export default mongoose.model('BusinessSettings', businessSettingsSchema);
