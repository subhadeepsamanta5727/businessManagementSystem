import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, Plus } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import Modal from '../components/Common/Modal';
import SubmitButton from '../components/Common/SubmitButton';
import { useAsyncSubmit } from '../hooks/useAsyncSubmit';
import { formatCurrency, formatDate, toInputDate } from '../utils/format';

const EXPENSE_CATEGORIES = ['Rent & Lease', 'Electricity & Internet', 'Logistics & Freight', 'Travel & Conveyance', 'Office & Admin', 'Marketing & Ads', 'Repairs & Maintenance', 'Misc'];

export default function ExpensesPage() {
  const { can } = useAuth();
  const { publicBusiness } = useSettings();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const sym = publicBusiness?.currencySymbol || '₹';

  const [expenses, setExpenses] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, runSave] = useAsyncSubmit();
  const [form, setForm] = useState({
    date: toInputDate(),
    category: 'Office & Admin',
    vendorName: '',
    paymentMode: 'cash',
    amount: '',
    gstApplicable: false,
    gstRate: 18,
    referenceNo: '',
    notes: '',
  });

  const loadExpenses = useCallback(async () => {
    try {
      const res = await api.get('/api/expenses');
      setExpenses(res.expenses || []);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [pushToast]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  useEffect(() => {
    if (searchParams.get('new') === '1' && can('expenses', 'create')) {
      setModalOpen(true);
      setSearchParams({});
    }
  }, [searchParams]);

  const handleCreate = async (e) => {
    e.preventDefault();
    await runSave(async () => {
      try {
        await api.post('/api/expenses', {
          ...form,
          amount: Number(form.amount),
          gstRate: Number(form.gstRate || 0),
        });
        pushToast('Expense recorded');
        setModalOpen(false);
        loadExpenses();
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleCancel = async (row) => {
    if (!window.confirm(`Cancel ${row.expenseNo}?`)) return;
    try {
      await api.post(`/api/expenses/${row._id}/cancel`);
      pushToast('Expense cancelled');
      loadExpenses();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const columns = [
    { key: 'expenseNo', label: 'Expense No', width: 125 },
    { key: 'date', label: 'Date', width: 110, accessor: (r) => formatDate(r.date) },
    { key: 'category', label: 'Category', width: 165 },
    { key: 'vendorName', label: 'Vendor / Paid To', width: 170 },
    { key: 'paymentMode', label: 'Mode', width: 85, render: (r) => <span className="uppercase text-[11px]">{r.paymentMode}</span> },
    { key: 'amount', label: 'Base Amt', align: 'right', width: 110, render: (r) => formatCurrency(r.amount, sym) },
    { key: 'gstAmount', label: 'GST ITC', align: 'right', width: 100, render: (r) => formatCurrency(r.gstAmount, sym) },
    { key: 'totalAmount', label: 'Total', align: 'right', width: 120, render: (r) => <strong>{formatCurrency(r.totalAmount, sym)}</strong> },
    { key: 'status', label: 'Status', width: 95, render: (r) => <span className="uppercase text-[11px] font-semibold">{r.status}</span> },
    {
      key: 'actions',
      label: 'Actions',
      width: 80,
      sortable: false,
      filterable: false,
      exportable: false,
      render: (r) =>
        r.status !== 'cancelled' && can('expenses', 'delete') ? (
          <button type="button" onClick={() => handleCancel(r)} className="p-1 text-red-500 hover:bg-red-500/10 rounded cursor-pointer">
            <Ban className="w-3.5 h-3.5" />
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Expenses</h1>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Track operational expenses with optional Input GST credit & Cash/Bank posting
          </p>
        </div>
        {can('expenses', 'create') && (
          <button
            type="button"
            data-shortcut-new="true"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-md cursor-pointer"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            <Plus className="w-4 h-4" /> Record Expense
          </button>
        )}
      </div>

      <SheetGrid title="Expenses" data={expenses} columns={columns} exportFilename="expenses" canExport={can('expenses', 'export')} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Expense" size="md">
        <form onSubmit={handleCreate} className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Date *</label>
              <input type="date" required value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Category *</label>
              <select value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Vendor / Payee</label>
              <input value={form.vendorName} onChange={(e) => setForm((p) => ({ ...p, vendorName: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Payment Mode</label>
              <select value={form.paymentMode} onChange={(e) => setForm((p) => ({ ...p, paymentMode: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
                <option value="cash">Cash</option>
                <option value="bank">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold mb-1">Base Amount *</label>
              <input type="number" step="any" min="1" required value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <label className="flex items-center gap-2 text-xs pb-2">
              <input type="checkbox" checked={form.gstApplicable} onChange={(e) => setForm((p) => ({ ...p, gstApplicable: e.target.checked }))} />
              Claim Input GST ({form.gstRate}%)
            </label>
          </div>
          {form.gstApplicable && (
            <div>
              <label className="block text-xs font-semibold mb-1">GST Rate %</label>
              <select value={form.gstRate} onChange={(e) => setForm((p) => ({ ...p, gstRate: Number(e.target.value) }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
                {[5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={saving}>Save Expense</SubmitButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
