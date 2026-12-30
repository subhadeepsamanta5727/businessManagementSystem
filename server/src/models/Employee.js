import mongoose from 'mongoose';

const employeeSchema = new mongoose.Schema(
  {
    empCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    designation: { type: String, trim: true, default: 'Staff' },
    department: { type: String, trim: true, default: 'Operations' },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    joinDate: { type: Date, default: Date.now },
    baseSalary: { type: Number, required: true, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    defaultDeductions: { type: Number, default: 0, min: 0 },
    bankName: { type: String, trim: true, default: '' },
    accountNumber: { type: String, trim: true, default: '' },
    ifsc: { type: String, trim: true, uppercase: true, default: '' },
    upiId: { type: String, trim: true, default: '' },
    pan: { type: String, trim: true, uppercase: true, default: '' },
    uanNumber: { type: String, trim: true, default: '' },
    esiNumber: { type: String, trim: true, default: '' },
    advanceBalance: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'resigned'], default: 'active' },
  },
  { timestamps: true }
);

export default mongoose.model('Employee', employeeSchema);
