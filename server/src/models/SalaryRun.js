import mongoose from 'mongoose';

const salaryRunSchema = new mongoose.Schema(
  {
    salaryNo: { type: String, required: true, unique: true, trim: true },
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    employeeName: { type: String, required: true },
    empCode: { type: String, required: true },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/, index: true }, // YYYY-MM
    payDate: { type: Date, required: true },
    workingDays: { type: Number, default: 30, min: 1, max: 31 },
    presentDays: { type: Number, default: 30, min: 0, max: 31 },
    lopDays: { type: Number, default: 0, min: 0, max: 31 },
    basicSalary: { type: Number, required: true, min: 0 },
    hra: { type: Number, default: 0, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    overtime: { type: Number, default: 0, min: 0 },
    bonus: { type: Number, default: 0, min: 0 },
    pfEmployee: { type: Number, default: 0, min: 0 },
    esiEmployee: { type: Number, default: 0, min: 0 },
    professionalTax: { type: Number, default: 0, min: 0 },
    tds: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    advanceRecovered: { type: Number, default: 0, min: 0 },
    employerPf: { type: Number, default: 0, min: 0 },
    employerEsi: { type: Number, default: 0, min: 0 },
    grossPay: { type: Number, required: true, min: 0 },
    totalDeductions: { type: Number, default: 0, min: 0 },
    netPay: { type: Number, required: true, min: 0 },
    paymentMode: { type: String, enum: ['bank', 'cash', 'upi', 'cheque'], default: 'bank' },
    referenceNo: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'approved', 'paid', 'cancelled'], default: 'paid' },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

salaryRunSchema.index({ employeeId: 1, month: 1 });

export default mongoose.model('SalaryRun', salaryRunSchema);
