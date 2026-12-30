import mongoose from 'mongoose';

const columnConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    visible: { type: Boolean, default: true },
    align: { type: String, enum: ['left', 'center', 'right'], default: 'left' },
    width: { type: String, default: 'auto' },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const extraFieldSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    value: { type: String, default: '' },
    position: { type: String, enum: ['header', 'footer'], default: 'header' },
  },
  { _id: false }
);

const invoiceTemplateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    voucherTypes: {
      type: [String],
      enum: ['sales', 'estimate', 'credit_note', 'purchase', 'debit_note', 'transfer'],
      default: ['sales'],
    },
    isDefaultFor: {
      type: [String],
      enum: ['sales', 'estimate', 'credit_note', 'purchase', 'debit_note', 'transfer'],
      default: [],
    },
    presetStyle: {
      type: String,
      enum: ['tally_boxed', 'modern_minimal', 'corporate_accent', 'compact_gst', 'executive_dark', 'elegant_serif', 'retail_stripe'],
      default: 'tally_boxed',
    },
    paperSize: { type: String, enum: ['A4', 'A5', 'THERMAL_80'], default: 'A4' },
    itemsPerPage: { type: Number, default: 0, min: 0, max: 60 },
    copyLabels: {
      type: [String],
      default: ['ORIGINAL FOR RECIPIENT'],
    },
    marginsMm: {
      top: { type: Number, default: 10 },
      right: { type: Number, default: 10 },
      bottom: { type: Number, default: 10 },
      left: { type: Number, default: 10 },
    },
    typography: {
      fontFamily: { type: String, default: 'Inter' },
      fontSizePt: { type: Number, default: 10 },
    },
    colors: {
      primary: { type: String, default: '#1e3a8a' },
      accent: { type: String, default: '#2563eb' },
      tableHeaderBg: { type: String, default: '#eff6ff' },
      tableHeaderText: { type: String, default: '#1e293b' },
      borderColor: { type: String, default: '#cbd5e1' },
      zebraStriping: { type: Boolean, default: false },
    },
    branding: {
      showLogo: { type: Boolean, default: true },
      logoPosition: { type: String, enum: ['left', 'center', 'right'], default: 'left' },
      logoSizePx: { type: Number, default: 64 },
      headerBgStyle: { type: String, enum: ['solid', 'tint', 'bordered'], default: 'bordered' },
      watermarkText: { type: String, default: '' },
      watermarkOpacity: { type: Number, default: 0.08 },
    },
    headerFields: {
      documentTitle: { type: String, default: 'TAX INVOICE' },
      showTradeName: { type: Boolean, default: true },
      showGstin: { type: Boolean, default: true },
      showPan: { type: Boolean, default: true },
      showAddress: { type: Boolean, default: true },
      showPhone: { type: Boolean, default: true },
      showEmail: { type: Boolean, default: true },
      showWebsite: { type: Boolean, default: false },
      showDueDate: { type: Boolean, default: true },
      showPoNumber: { type: Boolean, default: true },
      showEwayBill: { type: Boolean, default: true },
      showVehicleNo: { type: Boolean, default: true },
      showPlaceOfSupply: { type: Boolean, default: true },
    },
    partyFields: {
      showBillTo: { type: Boolean, default: true },
      showShipTo: { type: Boolean, default: true },
      showPartyGstin: { type: Boolean, default: true },
      showPartyPhone: { type: Boolean, default: true },
      showPartyBalance: { type: Boolean, default: false },
    },
    columns: {
      type: [columnConfigSchema],
      default: [
        { key: 'sr', label: '#', visible: true, align: 'center', width: '36px', order: 1 },
        { key: 'item', label: 'Item & Description', visible: true, align: 'left', width: 'auto', order: 2 },
        { key: 'hsn', label: 'HSN/SAC', visible: true, align: 'center', width: '76px', order: 3 },
        { key: 'qty', label: 'Qty', visible: true, align: 'right', width: '56px', order: 4 },
        { key: 'unit', label: 'Unit', visible: true, align: 'center', width: '52px', order: 5 },
        { key: 'rate', label: 'Rate', visible: true, align: 'right', width: '80px', order: 6 },
        { key: 'discount', label: 'Disc', visible: true, align: 'right', width: '64px', order: 7 },
        { key: 'taxable', label: 'Taxable', visible: true, align: 'right', width: '86px', order: 8 },
        { key: 'gst', label: 'GST', visible: true, align: 'right', width: '76px', order: 9 },
        { key: 'total', label: 'Amount', visible: true, align: 'right', width: '92px', order: 10 },
      ],
    },
    footerFields: {
      showHsnSummary: { type: Boolean, default: true },
      showAmountInWords: { type: Boolean, default: true },
      showRoundOff: { type: Boolean, default: true },
      showReceivedBalance: { type: Boolean, default: true },
      showBankDetails: { type: Boolean, default: true },
      showUpiQr: { type: Boolean, default: true },
      showTerms: { type: Boolean, default: true },
      customTerms: { type: String, default: '' },
      showDeclaration: { type: Boolean, default: true },
      declarationText: {
        type: String,
        default: 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.',
      },
      showSignature: { type: Boolean, default: true },
      showStamp: { type: Boolean, default: true },
      signatureSizePx: { type: Number, default: 44, min: 20, max: 140 },
      stampSizePx: { type: Number, default: 48, min: 20, max: 140 },
      signatoryPosition: { type: String, enum: ['left', 'center', 'right'], default: 'right' },
      stampLayout: { type: String, enum: ['stamp_left', 'sig_left', 'overlap'], default: 'stamp_left' },
      signatureOffsetX: { type: Number, default: 0, min: -80, max: 80 },
      signatureOffsetY: { type: Number, default: 0, min: -50, max: 50 },
      stampOffsetX: { type: Number, default: 0, min: -80, max: 80 },
      stampOffsetY: { type: Number, default: 0, min: -50, max: 50 },
      signatoryLabel: { type: String, default: 'Authorized Signatory' },
    },
    extraFields: { type: [extraFieldSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('InvoiceTemplate', invoiceTemplateSchema);
