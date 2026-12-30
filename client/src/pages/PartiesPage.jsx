import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Download, Edit3, Plus, Printer, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import Modal from '../components/Common/Modal';
import SubmitButton from '../components/Common/SubmitButton';
import { useAsyncSubmit } from '../hooks/useAsyncSubmit';
import { formatCurrency, formatDate, INDIAN_STATES } from '../utils/format';
import { exportRowsToSheet } from '../utils/exportSheet';

const initialForm = {
  name: '',
  partyType: 'customer',
  gstRegistrationType: 'unregistered',
  gstin: '',
  pan: '',
  phone: '',
  email: '',
  billingAddress: '',
  shippingAddress: '',
  stateCode: '27',
  stateName: 'Maharashtra',
  creditLimit: 0,
  creditDays: 0,
  openingBalance: 0,
  openingBalanceType: 'receivable',
  notes: '',
};

export default function PartiesPage() {
  const { can } = useAuth();
  const { publicBusiness } = useSettings();
  const { pushToast } = useToast();
  const sym = publicBusiness?.currencySymbol || '₹';

  const [parties, setParties] = useState([]);
  const [filterType, setFilterType] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [ledgerData, setLedgerData] = useState(null);
  const [saving, runSave] = useAsyncSubmit();

  const loadParties = useCallback(async () => {
    try {
      const url = filterType === 'all' ? '/api/parties' : `/api/parties?type=${filterType}`;
      const res = await api.get(url);
      setParties(res.parties || []);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [filterType, pushToast]);

  useEffect(() => {
    loadParties();
  }, [loadParties]);

  const handleSave = async (e) => {
    e.preventDefault();
    await runSave(async () => {
      try {
        const payload = {
          ...form,
          creditLimit: Number(form.creditLimit || 0),
          creditDays: Number(form.creditDays || 0),
          openingBalance: Number(form.openingBalance || 0),
        };
        if (editingId) {
          await api.put(`/api/parties/${editingId}`, payload);
          pushToast('Party updated');
        } else {
          await api.post('/api/parties', payload);
          pushToast('Party added');
        }
        setModalOpen(false);
        setEditingId(null);
        loadParties();
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleInlineEdit = async (row, key, value) => {
    try {
      await api.patch(`/api/parties/${row._id}/inline`, { [key]: value });
      pushToast('Cell updated');
      loadParties();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const openLedger = async (party) => {
    try {
      const res = await api.get(`/api/parties/${party._id}/ledger`);
      setLedgerData(res);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleDelete = async (party) => {
    if (!window.confirm(`Delete ${party.name}?`)) return;
    try {
      await api.delete(`/api/parties/${party._id}`);
      pushToast('Party deleted');
      loadParties();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const columns = [
    { key: 'name', label: 'Party Name', width: 210 },
    { key: 'partyType', label: 'Type', width: 100, render: (r) => <span className="uppercase text-[11px] font-semibold">{r.partyType}</span> },
    { key: 'phone', label: 'Phone', width: 130, editable: true },
    { key: 'email', label: 'Email', width: 180, editable: true },
    { key: 'gstin', label: 'GSTIN', width: 150 },
    { key: 'stateName', label: 'State', width: 120 },
    { key: 'creditLimit', label: 'Credit Limit', align: 'right', width: 120, editable: true, editType: 'number', render: (r) => formatCurrency(r.creditLimit, sym) },
    {
      key: 'currentBalance',
      label: 'Tally Balance',
      align: 'right',
      width: 145,
      render: (r) => (
        <span className={`font-bold ${r.currentBalance > 0 ? 'text-emerald-600' : r.currentBalance < 0 ? 'text-red-500' : ''}`}>
          {formatCurrency(Math.abs(r.currentBalance), sym)} {r.currentBalance > 0 ? 'Dr' : r.currentBalance < 0 ? 'Cr' : ''}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 120,
      sortable: false,
      filterable: false,
      exportable: false,
      render: (r) => (
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => openLedger(r)} title="Tally Ledger Statement" className="p-1 text-blue-600 hover:bg-blue-500/10 rounded cursor-pointer">
            <BookOpen className="w-3.5 h-3.5" />
          </button>
          {can('parties', 'edit') && (
            <button
              type="button"
              onClick={() => {
                setEditingId(r._id);
                setForm({ ...initialForm, ...r });
                setModalOpen(true);
              }}
              title="Edit Party"
              className="p-1 hover:bg-slate-500/15 rounded cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}
          {can('parties', 'delete') && (
            <button type="button" onClick={() => handleDelete(r)} title="Delete" className="p-1 text-red-500 hover:bg-red-500/10 rounded cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" />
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
          <h1 className="text-xl font-bold">Parties</h1>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Manage GSTIN, credit limits, and view Tally-style running Dr/Cr ledgers
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-2.5 py-1.5 text-xs border rounded-md bg-transparent"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <option value="all">All Parties</option>
            <option value="customer">Customers Only</option>
            <option value="supplier">Suppliers Only</option>
          </select>

          {can('parties', 'create') && (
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
              <Plus className="w-4 h-4" /> Add Party
            </button>
          )}
        </div>
      </div>

      <SheetGrid
        title="Parties"
        data={parties}
        columns={columns}
        exportFilename="parties"
        canEdit={can('parties', 'edit')}
        canExport={can('parties', 'export')}
        onCellEdit={handleInlineEdit}
      />

      {/* Party Form Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Party' : 'Add Customer / Supplier'} size="lg">
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Party Name *</label>
            <input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Party Type</label>
            <select value={form.partyType} onChange={(e) => setForm((p) => ({ ...p, partyType: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
              <option value="customer">Customer</option>
              <option value="supplier">Supplier</option>
              <option value="both">Both (Customer & Supplier)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">GST Type</label>
            <select value={form.gstRegistrationType} onChange={(e) => setForm((p) => ({ ...p, gstRegistrationType: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
              <option value="regular">Regular B2B</option>
              <option value="composition">Composition</option>
              <option value="unregistered">Unregistered</option>
              <option value="consumer">Consumer (B2C)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">GSTIN</label>
            <input value={form.gstin} onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">State</label>
            <select
              value={form.stateCode}
              onChange={(e) => {
                const st = INDIAN_STATES.find((s) => s.code === e.target.value);
                setForm((p) => ({ ...p, stateCode: e.target.value, stateName: st?.name || p.stateName }));
              }}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            >
              {INDIAN_STATES.map((s) => (
                <option key={s.code} value={s.code}>{s.code} - {s.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Opening Bal</label>
              <input type="number" min="0" value={form.openingBalance} onChange={(e) => setForm((p) => ({ ...p, openingBalance: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Dr / Cr</label>
              <select value={form.openingBalanceType} onChange={(e) => setForm((p) => ({ ...p, openingBalanceType: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
                <option value="receivable">To Receive (Dr)</option>
                <option value="payable">To Pay (Cr)</option>
              </select>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Billing Address</label>
            <textarea rows={2} value={form.billingAddress} onChange={(e) => setForm((p) => ({ ...p, billingAddress: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={saving}>Save Party</SubmitButton>
          </div>
        </form>
      </Modal>

      {/* Tally Party Ledger Modal */}
      <Modal
        open={Boolean(ledgerData)}
        onClose={() => setLedgerData(null)}
        title={`Tally Ledger — ${ledgerData?.party?.name || ''}`}
        subtitle={`Closing Balance: ${formatCurrency(Math.abs(ledgerData?.closingBalance || 0), sym)} ${(ledgerData?.closingBalance || 0) >= 0 ? 'Dr (Receivable)' : 'Cr (Payable)'}`}
        size="xl"
      >
        {ledgerData && (() => {
          const totalDebit = ledgerData.statement.reduce((s, r) => s + Number(r.debit || 0), 0);
          const totalCredit = ledgerData.statement.reduce((s, r) => s + Number(r.credit || 0), 0);
          const isReceivable = (ledgerData.closingBalance || 0) >= 0;

          const handleExportLedger = () => {
            const rows = [
              {
                Date: '-',
                Type: 'OPENING',
                VoucherNo: '-',
                Particulars: 'Opening Balance',
                Debit: '',
                Credit: '',
                Balance: `${Math.abs(ledgerData.openingSigned)} ${ledgerData.openingSigned >= 0 ? 'Dr' : 'Cr'}`,
              },
              ...ledgerData.statement.map((row) => ({
                Date: formatDate(row.date),
                Type: String(row.voucherType || '').toUpperCase(),
                VoucherNo: row.voucherNo,
                Particulars: row.narration,
                Debit: row.debit > 0 ? row.debit : '',
                Credit: row.credit > 0 ? row.credit : '',
                Balance: `${Math.abs(row.runningBalance)} ${row.runningBalance >= 0 ? 'Dr' : 'Cr'}`,
              })),
            ];
            exportRowsToSheet(rows, `ledger-${(ledgerData.party?.name || 'party').replace(/\s+/g, '-').toLowerCase()}`, 'xlsx');
            pushToast('Ledger exported to XLSX');
          };

          return (
            <div className="space-y-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="erp-card p-3">
                  <p className="text-[10.5px] font-bold uppercase opacity-65">Opening Balance</p>
                  <p className="text-sm font-extrabold mt-1 tabular-nums">
                    {formatCurrency(Math.abs(ledgerData.openingSigned), sym)} {ledgerData.openingSigned >= 0 ? 'Dr' : 'Cr'}
                  </p>
                </div>
                <div className="erp-card p-3">
                  <p className="text-[10.5px] font-bold uppercase opacity-65">Total Debit (Dr)</p>
                  <p className="text-sm font-extrabold mt-1 text-emerald-600 tabular-nums">
                    {formatCurrency(totalDebit, sym)}
                  </p>
                </div>
                <div className="erp-card p-3">
                  <p className="text-[10.5px] font-bold uppercase opacity-65">Total Credit (Cr)</p>
                  <p className="text-sm font-extrabold mt-1 text-rose-500 tabular-nums">
                    {formatCurrency(totalCredit, sym)}
                  </p>
                </div>
                <div
                  className="erp-card p-3 border"
                  style={{
                    borderColor: isReceivable ? 'color-mix(in srgb, #10b981 40%, var(--color-border))' : 'color-mix(in srgb, #f59e0b 40%, var(--color-border))',
                    backgroundColor: isReceivable ? 'color-mix(in srgb, #10b981 8%, var(--color-card-bg))' : 'color-mix(in srgb, #f59e0b 8%, var(--color-card-bg))',
                  }}
                >
                  <p className="text-[10.5px] font-bold uppercase opacity-75">Closing Balance</p>
                  <p className={`text-sm font-extrabold mt-1 tabular-nums ${isReceivable ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {formatCurrency(Math.abs(ledgerData.closingBalance || 0), sym)} {isReceivable ? 'Dr' : 'Cr'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                <span className="text-xs opacity-70">
                  Showing {ledgerData.statement.length} posted ledger entries
                  {ledgerData.party?.gstin ? ` • GSTIN: ${ledgerData.party.gstin}` : ''}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportLedger}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer hover:bg-slate-500/10"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <Download className="w-3.5 h-3.5" /> Export XLSX
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print Ledger
                  </button>
                </div>
              </div>

              <div className="border rounded-xl overflow-x-auto" style={{ borderColor: 'var(--color-border)' }}>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b bg-slate-500/[0.07] text-left font-bold" style={{ borderColor: 'var(--color-border)' }}>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Voucher Type</th>
                      <th className="p-2.5">Voucher No</th>
                      <th className="p-2.5">Particulars</th>
                      <th className="p-2.5 text-right">Debit (Dr)</th>
                      <th className="p-2.5 text-right">Credit (Cr)</th>
                      <th className="p-2.5 text-right">Running Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b font-semibold bg-slate-500/[0.04]" style={{ borderColor: 'var(--color-border)' }}>
                      <td colSpan={6} className="p-2.5">Opening Balance</td>
                      <td className="p-2.5 text-right tabular-nums">
                        {formatCurrency(Math.abs(ledgerData.openingSigned), sym)} {ledgerData.openingSigned >= 0 ? 'Dr' : 'Cr'}
                      </td>
                    </tr>
                    {ledgerData.statement.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-6 text-center opacity-60">
                          No voucher movements recorded yet.
                        </td>
                      </tr>
                    ) : (
                      ledgerData.statement.map((row) => (
                        <tr key={row._id} className="border-b hover:bg-slate-500/[0.03]" style={{ borderColor: 'var(--color-border)' }}>
                          <td className="p-2.5 whitespace-nowrap">{formatDate(row.date)}</td>
                          <td className="p-2.5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-500/12">
                              {String(row.voucherType || '').replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="p-2.5 font-mono font-semibold whitespace-nowrap">{row.voucherNo}</td>
                          <td className="p-2.5">{row.narration}</td>
                          <td className="p-2.5 text-right tabular-nums text-emerald-600 font-medium">
                            {row.debit > 0 ? formatCurrency(row.debit, sym) : '-'}
                          </td>
                          <td className="p-2.5 text-right tabular-nums text-rose-500 font-medium">
                            {row.credit > 0 ? formatCurrency(row.credit, sym) : '-'}
                          </td>
                          <td className="p-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                            {formatCurrency(Math.abs(row.runningBalance), sym)} {row.runningBalance >= 0 ? 'Dr' : 'Cr'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-500/[0.07] font-extrabold border-t" style={{ borderColor: 'var(--color-border)' }}>
                      <td colSpan={4} className="p-2.5 text-right uppercase text-[11px]">Period Totals &amp; Closing</td>
                      <td className="p-2.5 text-right tabular-nums text-emerald-600">{formatCurrency(totalDebit, sym)}</td>
                      <td className="p-2.5 text-right tabular-nums text-rose-500">{formatCurrency(totalCredit, sym)}</td>
                      <td className="p-2.5 text-right tabular-nums">
                        {formatCurrency(Math.abs(ledgerData.closingBalance || 0), sym)} {isReceivable ? 'Dr' : 'Cr'}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
