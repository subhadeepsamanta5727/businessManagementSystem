import { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import Modal from '../components/Common/Modal';
import SubmitButton from '../components/Common/SubmitButton';
import { useAsyncSubmit } from '../hooks/useAsyncSubmit';
import { formatCurrency } from '../utils/format';

const initialForm = {
  empCode: '',
  name: '',
  designation: '',
  department: 'Operations',
  phone: '',
  email: '',
  baseSalary: 25000,
  allowances: 0,
  defaultDeductions: 0,
  bankName: '',
  accountNumber: '',
  ifsc: '',
  upiId: '',
  pan: '',
  uanNumber: '',
  esiNumber: '',
  status: 'active',
};

export default function EmployeesPage() {
  const { can } = useAuth();
  const { publicBusiness } = useSettings();
  const { pushToast } = useToast();
  const sym = publicBusiness?.currencySymbol || '₹';

  const [employees, setEmployees] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, runSave] = useAsyncSubmit();

  const loadData = useCallback(async () => {
    try {
      const res = await api.get('/api/employees');
      setEmployees(res.employees || []);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e) => {
    e.preventDefault();
    await runSave(async () => {
      try {
        const payload = {
          ...form,
          status: form.status === 'inactive' ? 'resigned' : form.status || 'active',
          baseSalary: Number(form.baseSalary || 0),
          allowances: Number(form.allowances || 0),
          defaultDeductions: Number(form.defaultDeductions || 0),
        };
        if (editingId) {
          await api.put(`/api/employees/${editingId}`, payload);
          pushToast('Employee updated');
        } else {
          await api.post('/api/employees', payload);
          pushToast('Employee added');
        }
        setModalOpen(false);
        setEditingId(null);
        loadData();
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleStatusChange = async (emp, nextStatus) => {
    if (!can('employees', 'edit') || emp.status === nextStatus) return;
    try {
      await api.patch(`/api/employees/${emp._id}/status`, { status: nextStatus });
      pushToast(`${emp.name} marked ${nextStatus}`);
      loadData();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const filteredEmployees =
    statusFilter === 'all'
      ? employees
      : employees.filter((e) => (e.status === 'inactive' ? 'resigned' : e.status || 'active') === statusFilter);

  const columns = [
    { key: 'empCode', label: 'Emp Code', width: 105 },
    { key: 'name', label: 'Employee Name', width: 190 },
    { key: 'designation', label: 'Designation', width: 150 },
    { key: 'department', label: 'Department', width: 120 },
    { key: 'phone', label: 'Phone', width: 130 },
    { key: 'baseSalary', label: 'Base Salary', align: 'right', width: 120, render: (r) => formatCurrency(r.baseSalary, sym) },
    { key: 'allowances', label: 'Allowances', align: 'right', width: 110, render: (r) => formatCurrency(r.allowances, sym) },
    { key: 'bankName', label: 'Bank', width: 120 },
    { key: 'accountNumber', label: 'Bank A/c', width: 135 },
    { key: 'ifsc', label: 'IFSC Code', width: 120 },
    { key: 'upiId', label: 'UPI ID', width: 140 },
    {
      key: 'status',
      label: 'Status',
      width: 120,
      render: (r) => {
        const curStatus = r.status === 'inactive' ? 'resigned' : r.status || 'active';
        return can('employees', 'edit') ? (
          <select
            aria-label={`Status for ${r.name}`}
            value={curStatus}
            onChange={(e) => handleStatusChange(r, e.target.value)}
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase border cursor-pointer outline-none ${
              curStatus === 'resigned'
                ? 'bg-red-500/15 text-red-500 border-red-500/30'
                : 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
            }`}
          >
            <option value="active">Active</option>
            <option value="resigned">Resigned</option>
          </select>
        ) : (
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
              curStatus === 'resigned' ? 'bg-red-500/15 text-red-500' : 'bg-emerald-500/15 text-emerald-600'
            }`}
          >
            {curStatus}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 75,
      sortable: false,
      filterable: false,
      exportable: false,
      render: (r) =>
        can('employees', 'edit') ? (
          <button
            type="button"
            onClick={() => {
              setEditingId(r._id);
              setForm({ ...initialForm, ...r });
              setModalOpen(true);
            }}
            className="p-1 hover:bg-slate-500/15 rounded cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Employees</h1>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Staff directory, salary structures, and masked bank security
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by employee status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border rounded-md cursor-pointer"
            style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="resigned">Resigned Only</option>
          </select>
          {can('employees', 'create') && (
            <button
              type="button"
              data-shortcut-new="true"
              onClick={() => {
                setEditingId(null);
                setForm(initialForm);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-md cursor-pointer"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              <Plus className="w-4 h-4" /> Add Employee
            </button>
          )}
        </div>
      </div>

      <SheetGrid title="Employees" data={filteredEmployees} columns={columns} exportFilename="employees" canExport={can('employees', 'export')} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Employee' : 'Add Employee'} size="lg">
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Emp Code (Auto if blank)</label>
            <input placeholder="e.g. EMP-003" value={form.empCode || ''} onChange={(e) => setForm((p) => ({ ...p, empCode: e.target.value.toUpperCase() }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name *</label>
            <input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Designation</label>
            <input value={form.designation} onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Department</label>
            <input value={form.department} onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Base Salary *</label>
            <input type="number" min="0" required value={form.baseSalary} onChange={(e) => setForm((p) => ({ ...p, baseSalary: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Allowances</label>
            <input type="number" min="0" value={form.allowances} onChange={(e) => setForm((p) => ({ ...p, allowances: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Default Deductions</label>
            <input type="number" min="0" value={form.defaultDeductions} onChange={(e) => setForm((p) => ({ ...p, defaultDeductions: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Bank Name</label>
            <input value={form.bankName} onChange={(e) => setForm((p) => ({ ...p, bankName: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Bank Account No</label>
            <input value={form.accountNumber} onChange={(e) => setForm((p) => ({ ...p, accountNumber: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">IFSC Code</label>
            <input placeholder="e.g. HDFC0000240" value={form.ifsc} onChange={(e) => setForm((p) => ({ ...p, ifsc: e.target.value.toUpperCase() }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">UPI ID</label>
            <input placeholder="e.g. staff@upi" value={form.upiId || ''} onChange={(e) => setForm((p) => ({ ...p, upiId: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">PAN</label>
            <input placeholder="e.g. ABCDE1234F" value={form.pan || ''} onChange={(e) => setForm((p) => ({ ...p, pan: e.target.value.toUpperCase() }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">PF UAN Number</label>
            <input placeholder="12-digit UAN" value={form.uanNumber || ''} onChange={(e) => setForm((p) => ({ ...p, uanNumber: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">ESI IP Number</label>
            <input placeholder="17-digit ESI No" value={form.esiNumber || ''} onChange={(e) => setForm((p) => ({ ...p, esiNumber: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Status</label>
            <select
              value={form.status === 'inactive' ? 'resigned' : form.status || 'active'}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded cursor-pointer"
              style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
            >
              <option value="active">Active</option>
              <option value="resigned">Resigned</option>
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={saving}>Save Employee</SubmitButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
