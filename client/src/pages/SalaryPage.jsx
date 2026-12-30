import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ban, Calculator, HandCoins, Plus, Printer } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import Modal from '../components/Common/Modal';
import SubmitButton from '../components/Common/SubmitButton';
import { useAsyncSubmit } from '../hooks/useAsyncSubmit';
import { formatCurrency, formatDate, numberToIndianWords, toInputDate } from '../utils/format';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export default function SalaryPage() {
  const { can } = useAuth();
  const { publicBusiness } = useSettings();
  const { pushToast } = useToast();
  const sym = publicBusiness?.currencySymbol || '₹';

  const [salaries, setSalaries] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [business, setBusiness] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [payslip, setPayslip] = useState(null);
  const [payingSalary, runPaySalary] = useAsyncSubmit();
  const [issuingAdvance, runIssueAdvance] = useAsyncSubmit();

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const emptyForm = {
    employeeId: '',
    month: defaultMonth,
    payDate: toInputDate(),
    workingDays: 30,
    presentDays: 30,
    basicSalary: 0,
    hra: 0,
    allowances: 0,
    overtime: 0,
    bonus: 0,
    pfEmployee: 0,
    esiEmployee: 0,
    professionalTax: 0,
    tds: 0,
    deductions: 0,
    advanceRecovered: 0,
    employerPf: 0,
    employerEsi: 0,
    paymentMode: 'bank',
    referenceNo: '',
    notes: '',
  };

  const [form, setForm] = useState(emptyForm);
  const [advForm, setAdvForm] = useState({
    employeeId: '',
    date: toInputDate(),
    amount: '',
    paymentMode: 'cash',
    referenceNo: '',
  });

  const loadData = useCallback(async () => {
    try {
      const [sRes, eRes, bRes] = await Promise.all([
        api.get('/api/salary'),
        api.get('/api/employees'),
        api.get('/api/settings/business'),
      ]);
      setSalaries(sRes.salaries || []);
      setEmployees((eRes.employees || []).filter((e) => e.status === 'active'));
      setBusiness(bRes.businessSettings);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedEmployee = useMemo(
    () => employees.find((e) => String(e._id) === String(form.employeeId)) || null,
    [employees, form.employeeId]
  );

  const handleEmployeeSelect = (empId) => {
    const emp = employees.find((x) => x._id === empId);
    if (!emp) {
      setForm((p) => ({ ...p, employeeId: '', basicSalary: 0, allowances: 0, deductions: 0 }));
      return;
    }
    const ratio = Math.min(1, Number(form.presentDays || 30) / Math.max(1, Number(form.workingDays || 30)));
    setForm((p) => ({
      ...p,
      employeeId: empId,
      basicSalary: round2(emp.baseSalary * ratio),
      hra: 0,
      allowances: round2((emp.allowances || 0) * ratio),
      deductions: emp.defaultDeductions || 0,
      advanceRecovered: 0,
    }));
  };

  const handleAttendanceChange = (field, val) => {
    const nextWorking = field === 'workingDays' ? Math.max(1, Number(val || 30)) : Math.max(1, Number(form.workingDays || 30));
    const nextPresent = field === 'presentDays' ? Math.max(0, Math.min(nextWorking, Number(val || 0))) : Math.min(nextWorking, Number(form.presentDays || 0));
    const ratio = Math.min(1, nextPresent / nextWorking);
    setForm((p) => ({
      ...p,
      [field]: val,
      ...(selectedEmployee
        ? {
            basicSalary: round2(selectedEmployee.baseSalary * ratio),
            allowances: round2((selectedEmployee.allowances || 0) * ratio),
          }
        : {}),
    }));
  };

  const payrollPreview = useMemo(() => {
    const lopDays = Math.max(0, round2(Number(form.workingDays || 30) - Number(form.presentDays || 0)));
    const grossPay = round2(
      Number(form.basicSalary || 0) +
        Number(form.hra || 0) +
        Number(form.allowances || 0) +
        Number(form.overtime || 0) +
        Number(form.bonus || 0)
    );
    const totalDeductions = round2(
      Number(form.pfEmployee || 0) +
        Number(form.esiEmployee || 0) +
        Number(form.professionalTax || 0) +
        Number(form.tds || 0) +
        Number(form.deductions || 0) +
        Number(form.advanceRecovered || 0)
    );
    const netPay = Math.max(0, round2(grossPay - totalDeductions));
    const employerContrib = round2(Number(form.employerPf || 0) + Number(form.employerEsi || 0));
    const ctcImpact = round2(grossPay + employerContrib);
    return { lopDays, grossPay, totalDeductions, netPay, employerContrib, ctcImpact };
  }, [form]);

  const handleAutoCalcStatutory = () => {
    const basic = Number(form.basicSalary || 0);
    const gross = payrollPreview.grossPay;
    const pfWage = Math.min(basic, 15000);
    const pfEmp = Math.round(pfWage * 0.12);
    const pfEr = Math.round(pfWage * 0.12);
    const esiEligible = gross > 0 && gross <= 21000;
    const esiEmp = esiEligible ? Math.ceil(gross * 0.0075) : 0;
    const esiEr = esiEligible ? Math.ceil(gross * 0.0325) : 0;
    const pt = gross >= 15000 ? 200 : 0;

    setForm((p) => ({
      ...p,
      pfEmployee: pfEmp,
      employerPf: pfEr,
      esiEmployee: esiEmp,
      employerEsi: esiEr,
      professionalTax: pt,
    }));
    pushToast('Calculated PF (12%), ESI (0.75%/3.25%) & Professional Tax');
  };

  const handlePaySalary = async (e) => {
    e.preventDefault();
    await runPaySalary(async () => {
      try {
        const res = await api.post('/api/salary', {
          ...form,
          workingDays: Number(form.workingDays),
          presentDays: Number(form.presentDays),
          basicSalary: Number(form.basicSalary || 0),
          hra: Number(form.hra || 0),
          allowances: Number(form.allowances || 0),
          overtime: Number(form.overtime || 0),
          bonus: Number(form.bonus || 0),
          pfEmployee: Number(form.pfEmployee || 0),
          esiEmployee: Number(form.esiEmployee || 0),
          professionalTax: Number(form.professionalTax || 0),
          tds: Number(form.tds || 0),
          deductions: Number(form.deductions || 0),
          advanceRecovered: Number(form.advanceRecovered || 0),
          employerPf: Number(form.employerPf || 0),
          employerEsi: Number(form.employerEsi || 0),
        });
        pushToast('Salary processed & posted to Tally ledger');
        setModalOpen(false);
        loadData();
        if (res?.salary) setPayslip(res.salary);
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleGiveAdvance = async (e) => {
    e.preventDefault();
    await runIssueAdvance(async () => {
      try {
        const res = await api.post('/api/salary/advance', {
          ...advForm,
          amount: Number(advForm.amount),
        });
        pushToast(`Advance ${res.advanceNo} recorded`);
        setAdvanceModalOpen(false);
        loadData();
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleCancel = async (row) => {
    if (!window.confirm(`Cancel salary ${row.salaryNo}?`)) return;
    try {
      await api.post(`/api/salary/${row._id}/cancel`);
      pushToast('Salary cancelled');
      loadData();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const columns = [
    { key: 'salaryNo', label: 'Slip No', width: 125 },
    { key: 'month', label: 'Month', width: 90 },
    { key: 'payDate', label: 'Pay Date', width: 110, accessor: (r) => formatDate(r.payDate) },
    { key: 'employeeName', label: 'Employee', width: 175 },
    { key: 'empCode', label: 'Code', width: 90 },
    { key: 'grossPay', label: 'Gross Pay', align: 'right', width: 115, render: (r) => formatCurrency(r.grossPay, sym) },
    { key: 'pfEmployee', label: 'PF (Emp)', align: 'right', width: 95, render: (r) => (r.pfEmployee > 0 ? formatCurrency(r.pfEmployee, sym) : '-') },
    { key: 'esiEmployee', label: 'ESI', align: 'right', width: 85, render: (r) => (r.esiEmployee > 0 ? formatCurrency(r.esiEmployee, sym) : '-') },
    { key: 'ptTds', label: 'PT / TDS', align: 'right', width: 95, render: (r) => ((r.professionalTax || 0) + (r.tds || 0) > 0 ? formatCurrency((r.professionalTax || 0) + (r.tds || 0), sym) : '-') },
    {
      key: 'totalDeductions',
      label: 'All Ded.',
      align: 'right',
      width: 105,
      render: (r) =>
        formatCurrency(
          r.totalDeductions ?? (r.pfEmployee || 0) + (r.esiEmployee || 0) + (r.professionalTax || 0) + (r.tds || 0) + (r.deductions || 0) + (r.advanceRecovered || 0),
          sym
        ),
    },
    { key: 'netPay', label: 'Net Paid', align: 'right', width: 120, render: (r) => <strong className="text-emerald-600">{formatCurrency(r.netPay, sym)}</strong> },
    { key: 'paymentMode', label: 'Mode', width: 80 },
    { key: 'status', label: 'Status', width: 85 },
    {
      key: 'actions',
      label: 'Actions',
      width: 90,
      sortable: false,
      filterable: false,
      exportable: false,
      render: (r) => (
        <div className="flex gap-1">
          <button type="button" onClick={() => setPayslip(r)} title="Print Payslip" className="p-1 text-blue-600 hover:bg-blue-500/10 rounded cursor-pointer">
            <Printer className="w-3.5 h-3.5" />
          </button>
          {r.status !== 'cancelled' && can('salary', 'delete') && (
            <button type="button" onClick={() => handleCancel(r)} title="Cancel" className="p-1 text-red-500 hover:bg-red-500/10 rounded cursor-pointer">
              <Ban className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Salary &amp; Payroll</h1>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Earnings, PF / ESI / PT / TDS statutory deductions, employee advances &amp; A4 payslips
          </p>
        </div>
        {can('salary', 'create') && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setAdvForm({ employeeId: employees[0]?._id || '', date: toInputDate(), amount: '', paymentMode: 'cash', referenceNo: '' });
                setAdvanceModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border rounded-md cursor-pointer hover:bg-slate-500/10"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <HandCoins className="w-4 h-4 text-amber-600" /> Give Advance
            </button>
            <button
              type="button"
              data-shortcut-new="true"
              onClick={() => {
                setForm(emptyForm);
                setModalOpen(true);
              }}
              className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Run Payroll
            </button>
          </div>
        )}
      </div>

      <SheetGrid title="Salary Payroll" data={salaries} columns={columns} exportFilename="salary-payroll" canExport={can('salary', 'export')} />

      {/* Run Payroll Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Run Employee Salary" subtitle="Auto-computes pro-rata earnings, statutory PF/ESI/PT/TDS & posts Tally ledgers" size="xl">
        <form onSubmit={handlePaySalary} className="space-y-4 text-sm">
          {/* Employee, Month, Attendance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Employee *</label>
              <select
                required
                value={form.employeeId}
                onChange={(e) => handleEmployeeSelect(e.target.value)}
                className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <option value="">-- Select Employee --</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.name} ({e.empCode}) — Base: {formatCurrency(e.baseSalary, sym)}
                  </option>
                ))}
              </select>
              {selectedEmployee && (
                <p className="text-[11px] mt-1 opacity-75">
                  {selectedEmployee.designation} • Advance Due: <strong className="text-amber-600">{formatCurrency(selectedEmployee.advanceBalance || 0, sym)}</strong>
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Salary Month</label>
              <input type="month" required value={form.month} onChange={(e) => setForm((p) => ({ ...p, month: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Pay Date</label>
              <input type="date" required value={form.payDate} onChange={(e) => setForm((p) => ({ ...p, payDate: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Work Days</label>
                <input type="number" min="1" max="31" value={form.workingDays} onChange={(e) => handleAttendanceChange('workingDays', e.target.value)} className="w-full px-2 py-1.5 border rounded bg-transparent text-right" style={{ borderColor: 'var(--color-border)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Present</label>
                <input type="number" min="0" max="31" step="0.5" value={form.presentDays} onChange={(e) => handleAttendanceChange('presentDays', e.target.value)} className="w-full px-2 py-1.5 border rounded bg-transparent text-right" style={{ borderColor: 'var(--color-border)' }} />
              </div>
              {payrollPreview.lopDays > 0 && (
                <p className="col-span-2 text-[10.5px] text-amber-600 font-medium">LOP Days: {payrollPreview.lopDays}</p>
              )}
            </div>
          </div>

          {/* 2-Column Earnings & Deductions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Earnings */}
            <div className="border rounded-md p-3 space-y-2.5" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex items-center justify-between border-b pb-1.5" style={{ borderColor: 'var(--color-border)' }}>
                <span className="font-bold text-emerald-600 uppercase tracking-wider">Earnings</span>
                <span className="font-bold">Gross: {formatCurrency(payrollPreview.grossPay, sym)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Basic Salary</label>
                  <input type="number" min="0" step="any" value={form.basicSalary} onChange={(e) => setForm((p) => ({ ...p, basicSalary: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
                <div>
                  <label className="block font-semibold mb-1">HRA</label>
                  <input type="number" min="0" step="any" value={form.hra} onChange={(e) => setForm((p) => ({ ...p, hra: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Allowances</label>
                  <input type="number" min="0" step="any" value={form.allowances} onChange={(e) => setForm((p) => ({ ...p, allowances: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Overtime Pay</label>
                  <input type="number" min="0" step="any" value={form.overtime} onChange={(e) => setForm((p) => ({ ...p, overtime: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">Bonus / Incentive</label>
                  <input type="number" min="0" step="any" value={form.bonus} onChange={(e) => setForm((p) => ({ ...p, bonus: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
              </div>
            </div>

            {/* Statutory & Other Deductions */}
            <div className="border rounded-md p-3 space-y-2.5" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex items-center justify-between border-b pb-1.5" style={{ borderColor: 'var(--color-border)' }}>
                <span className="font-bold text-red-500 uppercase tracking-wider">Deductions</span>
                <button
                  type="button"
                  onClick={handleAutoCalcStatutory}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold border rounded text-blue-600 hover:bg-blue-500/10 cursor-pointer"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <Calculator className="w-3 h-3" /> Auto-Calc PF / ESI / PT
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Employee PF (12%)</label>
                  <input type="number" min="0" step="any" value={form.pfEmployee} onChange={(e) => setForm((p) => ({ ...p, pfEmployee: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Employee ESI (0.75%)</label>
                  <input type="number" min="0" step="any" value={form.esiEmployee} onChange={(e) => setForm((p) => ({ ...p, esiEmployee: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Professional Tax (PT)</label>
                  <input type="number" min="0" step="any" value={form.professionalTax} onChange={(e) => setForm((p) => ({ ...p, professionalTax: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
                <div>
                  <label className="block font-semibold mb-1">TDS (Income Tax)</label>
                  <input type="number" min="0" step="any" value={form.tds} onChange={(e) => setForm((p) => ({ ...p, tds: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Other Deductions</label>
                  <input type="number" min="0" step="any" value={form.deductions} onChange={(e) => setForm((p) => ({ ...p, deductions: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Advance Recovery {selectedEmployee?.advanceBalance > 0 ? `(Max ₹${selectedEmployee.advanceBalance})` : ''}
                  </label>
                  <input type="number" min="0" max={selectedEmployee?.advanceBalance || 0} step="any" value={form.advanceRecovered} onChange={(e) => setForm((p) => ({ ...p, advanceRecovered: e.target.value }))} className="w-full px-2 py-1 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
                </div>
              </div>
            </div>
          </div>

          {/* Employer Contributions + Payment Details + Live Net Pay */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs items-start">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">Employer PF (12%)</label>
                <input type="number" min="0" step="any" value={form.employerPf} onChange={(e) => setForm((p) => ({ ...p, employerPf: e.target.value }))} className="w-full px-2 py-1.5 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
              </div>
              <div>
                <label className="block font-semibold mb-1">Employer ESI (3.25%)</label>
                <input type="number" min="0" step="any" value={form.employerEsi} onChange={(e) => setForm((p) => ({ ...p, employerEsi: e.target.value }))} className="w-full px-2 py-1.5 border rounded text-right bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
              </div>
              <div>
                <label className="block font-semibold mb-1">Payment Mode</label>
                <select value={form.paymentMode} onChange={(e) => setForm((p) => ({ ...p, paymentMode: e.target.value }))} className="w-full px-2 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
                  <option value="bank">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">UTR / Ref No</label>
                <input value={form.referenceNo} onChange={(e) => setForm((p) => ({ ...p, referenceNo: e.target.value }))} className="w-full px-2 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Notes</label>
                <input placeholder="Optional payslip remarks" value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} className="w-full px-2 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
              </div>
            </div>

            <div className="p-3.5 border rounded-md space-y-1.5 bg-slate-500/[0.04]" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex justify-between">
                <span>Gross Earnings:</span>
                <span className="font-semibold">{formatCurrency(payrollPreview.grossPay, sym)}</span>
              </div>
              <div className="flex justify-between text-red-500">
                <span>Total Deductions:</span>
                <span className="font-semibold">- {formatCurrency(payrollPreview.totalDeductions, sym)}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold pt-1.5 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <span>Net Pay (In-Hand):</span>
                <span className="text-emerald-600">{formatCurrency(payrollPreview.netPay, sym)}</span>
              </div>
              <div className="flex justify-between text-[11px] opacity-75 pt-1 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <span>Total Employer Cost (CTC):</span>
                <span>{formatCurrency(payrollPreview.ctcImpact, sym)}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={payingSalary} onClick={() => setModalOpen(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={payingSalary} loadingText="Processing...">Process &amp; Pay Salary</SubmitButton>
          </div>
        </form>
      </Modal>

      {/* Give Salary Advance Modal */}
      <Modal open={advanceModalOpen} onClose={() => setAdvanceModalOpen(false)} title="Issue Salary Advance" subtitle="Debits Employee Advances & posts to Cash/Bank ledger" size="sm">
        <form onSubmit={handleGiveAdvance} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Employee *</label>
            <select required value={advForm.employeeId} onChange={(e) => setAdvForm((p) => ({ ...p, employeeId: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
              <option value="">-- Select Employee --</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.name} ({e.empCode})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Date *</label>
              <input type="date" required value={advForm.date} onChange={(e) => setAdvForm((p) => ({ ...p, date: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Amount *</label>
              <input type="number" min="1" step="any" required value={advForm.amount} onChange={(e) => setAdvForm((p) => ({ ...p, amount: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Mode</label>
              <select value={advForm.paymentMode} onChange={(e) => setAdvForm((p) => ({ ...p, paymentMode: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Ref No</label>
              <input value={advForm.referenceNo} onChange={(e) => setAdvForm((p) => ({ ...p, referenceNo: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={issuingAdvance} onClick={() => setAdvanceModalOpen(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={issuingAdvance} loadingText="Issuing..." className="px-4 py-1.5 text-xs">Issue Advance</SubmitButton>
          </div>
        </form>
      </Modal>

      {/* Upgraded A4 Payslip Modal */}
      <Modal open={Boolean(payslip)} onClose={() => setPayslip(null)} title={`Salary Slip — ${payslip?.salaryNo || ''}`} size="full">
        {payslip && (() => {
          const empInfo = typeof payslip.employeeId === 'object' ? payslip.employeeId : null;
          return (
            <div className="space-y-4">
              <div className="flex justify-end no-print">
                <button type="button" onClick={() => window.print()} className="btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold cursor-pointer">
                  <Printer className="w-4 h-4" /> Print / Save PDF
                </button>
              </div>
              <div className="print-only-sheet bg-white text-slate-900 p-7 border border-slate-300 mx-auto max-w-[210mm] space-y-4 text-xs shadow">
                <div className="flex items-center justify-between border-b-2 border-slate-800 pb-3">
                  <div className="flex items-center gap-3">
                    {business?.logoDataUrl && <img src={business.logoDataUrl} alt="Logo" className="h-12 object-contain" />}
                    <div>
                      <h2 className="text-lg font-extrabold uppercase text-slate-900">{business?.companyName || publicBusiness?.companyName}</h2>
                      {business?.address && <p className="text-[10.5px] text-slate-600">{business.address}</p>}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold uppercase text-blue-800">SALARY PAYSLIP</p>
                    <p className="font-semibold">Month: {payslip.month}</p>
                    <p className="font-mono text-[11px]">{payslip.salaryNo}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-1 bg-slate-50 p-3 border border-slate-200 text-[11px]">
                  <p><strong>Employee Name:</strong> {payslip.employeeName} ({payslip.empCode})</p>
                  <p><strong>Pay Date:</strong> {formatDate(payslip.payDate)}</p>
                  <p><strong>Designation / Dept:</strong> {empInfo?.designation || '-'} / {empInfo?.department || '-'}</p>
                  <p><strong>Attendance:</strong> {payslip.presentDays} / {payslip.workingDays} days {payslip.lopDays > 0 ? `(LOP: ${payslip.lopDays})` : ''}</p>
                  <p><strong>Bank &amp; A/c:</strong> {empInfo?.bankName || '-'} • {empInfo?.accountNumber || '-'}</p>
                  <p><strong>IFSC / PAN:</strong> {empInfo?.ifsc || '-'} / {empInfo?.pan || '-'}</p>
                  {(empInfo?.uanNumber || empInfo?.esiNumber) && (
                    <>
                      <p><strong>PF UAN No:</strong> {empInfo?.uanNumber || '-'}</p>
                      <p><strong>ESI IP No:</strong> {empInfo?.esiNumber || '-'}</p>
                    </>
                  )}
                </div>

                <table className="w-full border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="p-2 text-left border border-slate-300">Earnings</th>
                      <th className="p-2 text-right border border-slate-300">Amount</th>
                      <th className="p-2 text-left border border-slate-300">Deductions</th>
                      <th className="p-2 text-right border border-slate-300">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="p-2 border border-slate-300">Basic Salary</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency(payslip.basicSalary, sym)}</td>
                      <td className="p-2 border border-slate-300">Employee PF (EPF)</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency(payslip.pfEmployee || 0, sym)}</td>
                    </tr>
                    <tr>
                      <td className="p-2 border border-slate-300">House Rent Allowance (HRA)</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency(payslip.hra || 0, sym)}</td>
                      <td className="p-2 border border-slate-300">Employee ESI</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency(payslip.esiEmployee || 0, sym)}</td>
                    </tr>
                    <tr>
                      <td className="p-2 border border-slate-300">Other Allowances</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency(payslip.allowances || 0, sym)}</td>
                      <td className="p-2 border border-slate-300">Professional Tax (PT)</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency(payslip.professionalTax || 0, sym)}</td>
                    </tr>
                    <tr>
                      <td className="p-2 border border-slate-300">Overtime Pay</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency(payslip.overtime || 0, sym)}</td>
                      <td className="p-2 border border-slate-300">TDS (Income Tax)</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency(payslip.tds || 0, sym)}</td>
                    </tr>
                    <tr>
                      <td className="p-2 border border-slate-300">Bonus / Incentives</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency(payslip.bonus || 0, sym)}</td>
                      <td className="p-2 border border-slate-300">Other Ded. &amp; Advance Recovery</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency((payslip.deductions || 0) + (payslip.advanceRecovered || 0), sym)}</td>
                    </tr>
                    <tr className="font-bold bg-slate-50">
                      <td className="p-2 border border-slate-300">Gross Earnings</td>
                      <td className="p-2 text-right border border-slate-300">{formatCurrency(payslip.grossPay, sym)}</td>
                      <td className="p-2 border border-slate-300">Total Deductions</td>
                      <td className="p-2 text-right border border-slate-300">
                        {formatCurrency(
                          payslip.totalDeductions ?? (payslip.pfEmployee || 0) + (payslip.esiEmployee || 0) + (payslip.professionalTax || 0) + (payslip.tds || 0) + (payslip.deductions || 0) + (payslip.advanceRecovered || 0),
                          sym
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="flex justify-between items-center bg-emerald-50 border border-emerald-200 p-3">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-500">Net Salary Payable (In Words)</p>
                    <p className="font-bold text-slate-900">{numberToIndianWords(payslip.netPay)}</p>
                    {((payslip.employerPf || 0) > 0 || (payslip.employerEsi || 0) > 0) && (
                      <p className="text-[10px] text-slate-600 mt-1">
                        Employer Statutory Contributions: PF {formatCurrency(payslip.employerPf || 0, sym)} • ESI {formatCurrency(payslip.employerEsi || 0, sym)}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase font-bold text-slate-500">Net Paid ({payslip.paymentMode?.toUpperCase()})</p>
                    <p className="text-xl font-extrabold text-emerald-700">{formatCurrency(payslip.netPay, sym)}</p>
                  </div>
                </div>

                <div className="flex justify-between items-end pt-4 text-[10px] text-slate-500">
                  <span>{payslip.notes ? `Notes: ${payslip.notes}` : 'Computer-generated payslip'}</span>
                  <div className="text-right">
                    {business?.signatureDataUrl && <img src={business.signatureDataUrl} alt="Sign" className="h-10 ml-auto object-contain mb-1" />}
                    <p className="border-t border-slate-300 pt-1 w-36 font-semibold text-slate-700">Authorized Signatory</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
