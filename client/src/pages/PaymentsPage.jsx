import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, Download, Image as ImageIcon, Mail, MessageCircle, Plus, Printer, QrCode, Share2, Sparkles, Upload, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import Modal from '../components/Common/Modal';
import SubmitButton from '../components/Common/SubmitButton';
import PaymentReceiptRenderer from '../components/Invoice/PaymentReceiptRenderer';
import { useAsyncSubmit } from '../hooks/useAsyncSubmit';
import { formatCurrency, formatDate, toInputDate } from '../utils/format';
import { canNativeSharePdf, sharePdfDocument } from '../utils/pdfShare';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export default function PaymentsPage() {
  const { can } = useAuth();
  const { publicBusiness } = useSettings();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const sym = publicBusiness?.currencySymbol || '₹';

  const [payments, setPayments] = useState([]);
  const [parties, setParties] = useState([]);
  const [business, setBusiness] = useState(null);
  const [unpaidBills, setUnpaidBills] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [proofPreview, setProofPreview] = useState(null);
  const [receiptPayment, setReceiptPayment] = useState(null);
  const [receiptPaper, setReceiptPaper] = useState('A4');
  const [receiptExporting, setReceiptExporting] = useState('');
  const [receiptPdfNotice, setReceiptPdfNotice] = useState(null);
  const receiptContainerRef = useRef(null);
  const supportsFileShare = canNativeSharePdf();
  const [includeProofInReceipt, setIncludeProofInReceipt] = useState(true);
  const [saving, runSave] = useAsyncSubmit();

  const [form, setForm] = useState({
    paymentType: 'payment_in',
    date: toInputDate(),
    partyId: '',
    amount: '',
    paymentMode: 'upi',
    referenceNo: '',
    upiId: '',
    proofImageDataUrl: '',
    notes: '',
    allocations: {},
  });

  const loadData = useCallback(async () => {
    try {
      const [pRes, partyRes, bizRes] = await Promise.all([
        api.get('/api/payments'),
        api.get('/api/parties'),
        api.get('/api/settings/business'),
      ]);
      setPayments(pRes.payments || []);
      setParties(partyRes.parties || []);
      setBusiness(bizRes.businessSettings);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const defaultCompanyUpi = useMemo(() => {
    const banks = business?.bankAccounts || [];
    const def = banks.find((b) => b.isDefault) || banks[0];
    return def?.upiId || '';
  }, [business]);

  const loadUnpaidBills = useCallback(async (partyId, paymentType, prefillVoucherId = null, prefillAmount = null) => {
    if (!partyId) {
      setUnpaidBills([]);
      return;
    }
    try {
      const res = await api.get(`/api/payments/unpaid-bills/${partyId}?paymentType=${paymentType}`);
      const bills = res.bills || [];
      setUnpaidBills(bills);
      if (prefillVoucherId) {
        const target = bills.find((b) => String(b._id) === String(prefillVoucherId));
        if (target) {
          const amt = prefillAmount ? Math.min(Number(prefillAmount), target.balanceAmount) : target.balanceAmount;
          setForm((p) => ({
            ...p,
            amount: String(amt),
            allocations: { [target._id]: amt },
          }));
        }
      }
    } catch {
      setUnpaidBills([]);
    }
  }, []);

  useEffect(() => {
    const qPartyId = searchParams.get('partyId');
    const qVoucherId = searchParams.get('voucherId');
    const qAmount = searchParams.get('amount');
    const qType = searchParams.get('type') || 'payment_in';
    const isNew = searchParams.get('new') === '1';

    if ((isNew || qPartyId) && can('payments', 'create')) {
      setForm({
        paymentType: qType,
        date: toInputDate(),
        partyId: qPartyId || '',
        amount: qAmount || '',
        paymentMode: 'upi',
        referenceNo: '',
        upiId: qType === 'payment_in' ? defaultCompanyUpi : '',
        proofImageDataUrl: '',
        notes: '',
        allocations: {},
      });
      if (qPartyId) {
        loadUnpaidBills(qPartyId, qType, qVoucherId, qAmount);
      } else {
        setUnpaidBills([]);
      }
      setModalOpen(true);
      setSearchParams({});
    }
  }, [searchParams, can, defaultCompanyUpi, loadUnpaidBills, setSearchParams]);

  const filteredParties = useMemo(() => {
    const target = form.paymentType === 'payment_out' ? 'supplier' : 'customer';
    return parties.filter((p) => p.partyType === target || p.partyType === 'both');
  }, [parties, form.paymentType]);

  const totalAllocated = useMemo(() => {
    return round2(Object.values(form.allocations || {}).reduce((s, v) => s + Number(v || 0), 0));
  }, [form.allocations]);

  const unallocatedAdvance = Math.max(0, round2(Number(form.amount || 0) - totalAllocated));

  const toggleBillSelection = (bill, checked) => {
    setForm((prev) => {
      const nextAlloc = { ...(prev.allocations || {}) };
      if (checked) {
        nextAlloc[bill._id] = bill.balanceAmount;
      } else {
        delete nextAlloc[bill._id];
      }
      const nextSum = round2(Object.values(nextAlloc).reduce((s, v) => s + Number(v || 0), 0));
      return {
        ...prev,
        allocations: nextAlloc,
        amount: nextSum > 0 ? String(nextSum) : '',
      };
    });
  };

  const updateBillAllocation = (bill, rawVal) => {
    const val = Math.max(0, Math.min(bill.balanceAmount, Number(rawVal || 0)));
    setForm((prev) => {
      const nextAlloc = { ...(prev.allocations || {}) };
      if (val > 0) nextAlloc[bill._id] = val;
      else delete nextAlloc[bill._id];
      const nextSum = round2(Object.values(nextAlloc).reduce((s, v) => s + Number(v || 0), 0));
      return {
        ...prev,
        allocations: nextAlloc,
        amount: nextSum > 0 ? String(nextSum) : prev.amount,
      };
    });
  };

  const handleAutoAllocateFifo = () => {
    let remaining = Number(form.amount || 0);
    if (remaining <= 0) {
      return pushToast('Enter a payment amount first to auto-allocate', 'error');
    }
    const nextAlloc = {};
    for (const bill of unpaidBills) {
      if (remaining <= 0) break;
      const apply = round2(Math.min(remaining, bill.balanceAmount));
      if (apply > 0) {
        nextAlloc[bill._id] = apply;
        remaining = round2(remaining - apply);
      }
    }
    setForm((p) => ({ ...p, allocations: nextAlloc }));
  };

  const handleProofUpload = (file) => {
    if (!file) return;
    if (file.size > 1_200_000) {
      return pushToast('Transaction screenshot must be under 1.2 MB', 'error');
    }
    const reader = new FileReader();
    reader.onload = () => setForm((p) => ({ ...p, proofImageDataUrl: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    await runSave(async () => {
      try {
        const allocations = Object.entries(form.allocations)
          .filter(([, amt]) => Number(amt) > 0)
          .map(([voucherId, amountApplied]) => ({ voucherId, amountApplied: Number(amountApplied) }));

        const res = await api.post('/api/payments', {
          paymentType: form.paymentType,
          date: form.date,
          partyId: form.partyId,
          amount: Number(form.amount),
          paymentMode: form.paymentMode,
          referenceNo: form.referenceNo,
          upiId: form.paymentMode === 'upi' ? form.upiId || defaultCompanyUpi : '',
          proofImageDataUrl: form.proofImageDataUrl || '',
          notes: form.notes,
          allocations,
        });
        pushToast('Payment recorded & ledger updated');
        setModalOpen(false);
        loadData();
        if (res?.payment) setReceiptPayment(res.payment);
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleCancel = async (row) => {
    if (!window.confirm(`Cancel ${row.paymentNo}?`)) return;
    try {
      await api.post(`/api/payments/${row._id}/cancel`);
      pushToast('Payment cancelled');
      loadData();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const activeUpiId = form.paymentType === 'payment_in' ? form.upiId || defaultCompanyUpi : form.upiId;
  const qrAmount = Number(form.amount || 0);
  const upiQrUri = activeUpiId
    ? `upi://pay?pa=${encodeURIComponent(activeUpiId)}&pn=${encodeURIComponent(
        form.paymentType === 'payment_in' ? business?.companyName || 'Business' : 'Supplier'
      )}${qrAmount > 0 ? `&am=${qrAmount.toFixed(2)}` : ''}&cu=INR&tn=${encodeURIComponent(form.referenceNo || 'Invoice Payment')}`
    : '';

  const columns = [
    { key: 'paymentNo', label: 'Receipt / Pay No', width: 135 },
    { key: 'date', label: 'Date', width: 110, accessor: (r) => formatDate(r.date) },
    {
      key: 'paymentType',
      label: 'Type',
      width: 120,
      render: (r) => (
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${r.paymentType === 'payment_in' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>
          {r.paymentType === 'payment_in' ? 'PAYMENT IN' : 'PAYMENT OUT'}
        </span>
      ),
    },
    { key: 'partyName', label: 'Party', width: 200 },
    { key: 'paymentMode', label: 'Mode', width: 90, render: (r) => <span className="uppercase text-[11px]">{r.paymentMode}</span> },
    { key: 'referenceNo', label: 'Ref / UTR', width: 140 },
    { key: 'amount', label: 'Amount', align: 'right', width: 125, render: (r) => <strong>{formatCurrency(r.amount, sym)}</strong> },
    {
      key: 'settled',
      label: 'Settled Bills',
      width: 200,
      accessor: (r) => (r.allocations || []).map((a) => `${a.voucherNo} (${formatCurrency(a.amountApplied, sym)})`).join(', ') || 'On Account',
    },
    {
      key: 'proof',
      label: 'Proof',
      width: 75,
      sortable: false,
      filterable: false,
      exportable: false,
      render: (r) =>
        r.proofImageDataUrl ? (
          <button
            type="button"
            onClick={() => setProofPreview(r)}
            title="View Transaction Screenshot"
            className="p-1 text-blue-600 hover:bg-blue-500/10 rounded cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="opacity-35 text-xs">-</span>
        ),
    },
    { key: 'status', label: 'Status', width: 95 },
    {
      key: 'actions',
      label: 'Actions',
      width: 95,
      sortable: false,
      filterable: false,
      exportable: false,
      render: (r) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setReceiptPayment(r)}
            title="Print Payment Receipt"
            className="p-1 text-blue-600 hover:bg-blue-500/10 rounded cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
          {r.status !== 'cancelled' && can('payments', 'delete') && (
            <button type="button" onClick={() => handleCancel(r)} title="Cancel Payment" className="p-1 text-red-500 hover:bg-red-500/10 rounded cursor-pointer">
              <Ban className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const openModal = (paymentType) => {
    setForm({
      paymentType,
      date: toInputDate(),
      partyId: '',
      amount: '',
      paymentMode: 'upi',
      referenceNo: '',
      upiId: paymentType === 'payment_in' ? defaultCompanyUpi : '',
      proofImageDataUrl: '',
      notes: '',
      allocations: {},
    });
    setUnpaidBills([]);
    setModalOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Payment In / Out</h1>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Sales invoice-wise receipts &amp; supplier payouts with live UPI QR preview &amp; proof upload
          </p>
        </div>
        {can('payments', 'create') && (
          <div className="flex gap-2">
            <button
              type="button"
              data-shortcut-new="true"
              onClick={() => openModal('payment_in')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-md cursor-pointer bg-emerald-600 hover:bg-emerald-700"
            >
              <Plus className="w-4 h-4" /> Payment In
            </button>
            <button
              type="button"
              onClick={() => openModal('payment_out')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-md cursor-pointer bg-amber-600 hover:bg-amber-700"
            >
              <Plus className="w-4 h-4" /> Payment Out
            </button>
          </div>
        )}
      </div>

      <SheetGrid title="Payments" data={payments} columns={columns} exportFilename="payments" canExport={can('payments', 'export')} />

      {/* Record Payment In / Out Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.paymentType === 'payment_in' ? 'Record Payment In (Sales Invoice-Wise)' : 'Record Payment Out (Supplier Bill-Wise)'}
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">
                {form.paymentType === 'payment_in' ? 'Customer *' : 'Supplier *'}
              </label>
              <select
                required
                value={form.partyId}
                onChange={(e) => {
                  const id = e.target.value;
                  setForm((p) => ({ ...p, partyId: id, allocations: {} }));
                  loadUnpaidBills(id, form.paymentType);
                }}
                className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <option value="">-- Select {form.paymentType === 'payment_in' ? 'Customer' : 'Supplier'} --</option>
                {filteredParties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} (Bal: {formatCurrency(Math.abs(p.currentBalance), sym)} {p.currentBalance >= 0 ? 'Dr' : 'Cr'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Date *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Payment Mode</label>
              <select
                value={form.paymentMode}
                onChange={(e) => setForm((p) => ({ ...p, paymentMode: e.target.value }))}
                className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <option value="upi">UPI (QR Preview)</option>
                <option value="bank">Bank / NEFT / IMPS</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="card">Card</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Total Amount *</label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                className="w-full px-2.5 py-1.5 border rounded bg-transparent font-bold"
                style={{ borderColor: 'var(--color-border)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reference / UTR / Cheque No</label>
              <input
                placeholder="e.g. UTR / Txn ID"
                value={form.referenceNo}
                onChange={(e) => setForm((p) => ({ ...p, referenceNo: e.target.value }))}
                className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Notes</label>
              <input
                placeholder="Optional remarks"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              />
            </div>
          </div>

          {/* Invoice-Wise / Bill-Wise Selection */}
          {form.partyId && (
            <div className="border rounded-md p-3 space-y-2.5" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold">
                  {form.paymentType === 'payment_in' ? 'Settle Against Unpaid Sales Invoices' : 'Settle Against Unpaid Purchase Bills'}
                </p>
                {unpaidBills.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoAllocateFifo}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold border rounded hover:bg-blue-500/10 text-blue-600 cursor-pointer"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <Sparkles className="w-3 h-3" /> Auto-Allocate (Oldest First)
                  </button>
                )}
              </div>

              {unpaidBills.length === 0 ? (
                <p className="text-xs opacity-60 py-2">No unpaid bills found for this party. Payment will be recorded as On-Account Advance.</p>
              ) : (
                <>
                  <div className="overflow-x-auto max-h-52 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b text-left opacity-70" style={{ borderColor: 'var(--color-border)' }}>
                          <th className="py-1.5 w-8 text-center">Pick</th>
                          <th className="py-1.5">Bill / Invoice No</th>
                          <th className="py-1.5">Date</th>
                          <th className="py-1.5 text-right">Bill Total</th>
                          <th className="py-1.5 text-right">Due Bal</th>
                          <th className="py-1.5 text-right">Apply Now</th>
                        </tr>
                      </thead>
                      <tbody>
                        {unpaidBills.map((b) => {
                          const applied = Number(form.allocations[b._id] || 0);
                          const isChecked = applied > 0;
                          return (
                            <tr key={b._id} className="border-b last:border-b-0" style={{ borderColor: 'var(--color-border)' }}>
                              <td className="py-1.5 text-center">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => toggleBillSelection(b, e.target.checked)}
                                  className="accent-emerald-600 cursor-pointer"
                                />
                              </td>
                              <td className="py-1.5 font-mono font-semibold">{b.voucherNo}</td>
                              <td className="py-1.5">{formatDate(b.date)}</td>
                              <td className="py-1.5 text-right">{formatCurrency(b.grandTotal, sym)}</td>
                              <td className="py-1.5 text-right font-semibold text-amber-600">{formatCurrency(b.balanceAmount, sym)}</td>
                              <td className="py-1.5 text-right">
                                <input
                                  type="number"
                                  min="0"
                                  max={b.balanceAmount}
                                  step="any"
                                  placeholder="0"
                                  value={form.allocations[b._id] ?? ''}
                                  onChange={(e) => updateBillAllocation(b, e.target.value)}
                                  className="w-24 px-2 py-0.5 border rounded text-right bg-transparent font-semibold"
                                  style={{ borderColor: 'var(--color-border)' }}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] pt-1.5 border-t" style={{ borderColor: 'var(--color-border)' }}>
                    <span>Total Amount: <strong>{formatCurrency(form.amount || 0, sym)}</strong></span>
                    <span className="text-emerald-600">Settled to Bills: <strong>{formatCurrency(totalAllocated, sym)}</strong></span>
                    {unallocatedAdvance > 0 && (
                      <span className="text-blue-600">On-Account Advance: <strong>{formatCurrency(unallocatedAdvance, sym)}</strong></span>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* UPI QR Preview + Transaction Proof Upload Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {form.paymentMode === 'upi' && (
              <div className="border rounded-md p-3 flex items-center gap-4 text-xs" style={{ borderColor: 'var(--color-border)' }}>
                <div className="shrink-0 bg-white p-2 rounded border">
                  {upiQrUri ? (
                    <QRCodeSVG value={upiQrUri} size={108} />
                  ) : (
                    <div className="w-[108px] h-[108px] flex flex-col items-center justify-center text-slate-400 text-center p-2">
                      <QrCode className="w-6 h-6 mb-1" />
                      <span>Enter UPI ID</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-2 min-w-0">
                  <p className="font-bold flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-blue-600" />
                    {form.paymentType === 'payment_in' ? 'Customer Scan & Pay UPI QR' : 'Supplier UPI QR Preview'}
                  </p>
                  <div>
                    <label className="block text-[11px] opacity-75 mb-0.5">
                      {form.paymentType === 'payment_in' ? 'Receiving UPI ID' : 'Payee UPI ID (Optional)'}
                    </label>
                    <input
                      placeholder="e.g. business@hdfcbank"
                      value={form.upiId}
                      onChange={(e) => setForm((p) => ({ ...p, upiId: e.target.value }))}
                      className="w-full px-2 py-1 border rounded bg-transparent font-mono text-xs"
                      style={{ borderColor: 'var(--color-border)' }}
                    />
                  </div>
                  <p className="text-[11px] opacity-75">
                    QR Amount: <strong>{qrAmount > 0 ? formatCurrency(qrAmount, sym) : 'Dynamic (Enter on app)'}</strong>
                  </p>
                </div>
              </div>
            )}

            {/* Transaction Screenshot / Proof Upload */}
            <div
              className={`border rounded-md p-3 space-y-2 text-xs ${form.paymentMode !== 'upi' ? 'md:col-span-2' : ''}`}
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div className="flex items-center justify-between">
                <p className="font-bold flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-emerald-600" /> Transaction Proof / Receipt Screenshot
                </p>
                {form.proofImageDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, proofImageDataUrl: '' }))}
                    className="text-[11px] text-red-500 inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Remove
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                {form.proofImageDataUrl ? (
                  <img
                    src={form.proofImageDataUrl}
                    alt="Transaction proof preview"
                    className="w-24 h-24 object-cover rounded border bg-white shrink-0"
                  />
                ) : (
                  <div className="w-24 h-24 rounded border border-dashed flex items-center justify-center text-[11px] opacity-55 text-center p-2 shrink-0" style={{ borderColor: 'var(--color-border)' }}>
                    No Image
                  </div>
                )}
                <div className="space-y-1.5">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleProofUpload(e.target.files?.[0])}
                    className="block w-full text-[11px] cursor-pointer"
                  />
                  <p className="text-[10.5px] opacity-65">
                    Upload UPI screenshot, bank transfer slip, or cheque photo (PNG/JPG/WEBP, max 1.2 MB).
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>
              Cancel
            </button>
            <SubmitButton loading={saving}>
              Save Payment &amp; Settle
            </SubmitButton>
          </div>
        </form>
      </Modal>

      {/* Transaction Proof Viewer Modal */}
      <Modal
        open={Boolean(proofPreview)}
        onClose={() => setProofPreview(null)}
        title={`Transaction Proof — ${proofPreview?.paymentNo || ''}`}
        subtitle={`${proofPreview?.partyName || ''} • ${formatCurrency(proofPreview?.amount || 0, sym)}`}
        size="md"
      >
        {proofPreview?.proofImageDataUrl && (
          <div className="flex justify-center">
            <img src={proofPreview.proofImageDataUrl} alt="Transaction proof" className="max-h-[70vh] rounded border object-contain" />
          </div>
        )}
      </Modal>

      {/* Printable Payment Receipt Modal */}
      <Modal open={Boolean(receiptPayment)} onClose={() => setReceiptPayment(null)} title={`Payment Receipt — ${receiptPayment?.paymentNo || ''}`} size="full">
        {receiptPayment && (() => {
          const receiptParty = parties.find((p) => String(p._id) === String(receiptPayment.partyId));
          const handleReceiptPdfAction = async (channel) => {
            if (!receiptContainerRef.current) return;
            setReceiptExporting(channel);
            try {
              const company = (business?.companyName || 'Our Company').replace(/\.+$/, '');
              const isIn = receiptPayment.paymentType === 'payment_in';
              const docTitle = isIn ? 'Payment Receipt' : 'Payment Voucher';
              const msg = [
                `Hello ${receiptPayment.partyName || 'Partner'},`,
                ``,
                `Sharing ${docTitle} *${receiptPayment.paymentNo}* from *${company}*.`,
                `Date: ${formatDate(receiptPayment.date)}`,
                `Amount ${isIn ? 'Received' : 'Paid'}: ${formatCurrency(receiptPayment.amount, sym)}`,
                `Mode: ${String(receiptPayment.paymentMode || '').toUpperCase()}`,
                receiptPayment.referenceNo ? `Ref/UTR: ${receiptPayment.referenceNo}` : null,
                ``,
                `Thank you!`,
              ]
                .filter((x) => x !== null)
                .join('\n');

              const result = await sharePdfDocument({
                containerEl: receiptContainerRef.current,
                filename: `${receiptPayment.paymentNo || 'payment-receipt'}.pdf`,
                paperSize: receiptPaper,
                channel,
                recipientPhone: receiptParty?.phone || '',
                recipientEmail: receiptParty?.email || '',
                subject: `${docTitle} ${receiptPayment.paymentNo} — ${company}`,
                message: msg,
                pushToast,
              });
              if (result?.downloaded) {
                setReceiptPdfNotice({ filename: result.filename, channel: result.channel, pdfUrl: result.pdfUrl || '' });
              }
            } catch (err) {
              pushToast(err.message || 'Failed to generate PDF', 'error');
            } finally {
              setReceiptExporting('');
            }
          };

          return (
            <div className="space-y-4">
              <div
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 border rounded-xl no-print"
                style={{ backgroundColor: 'var(--color-surface-bg)', borderColor: 'var(--color-border)' }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={receiptPaper}
                    onChange={(e) => setReceiptPaper(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-medium border rounded-lg"
                    style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                  >
                    <option value="A4">A4 (210 × 297 mm)</option>
                    <option value="A5">A5 (Half Page)</option>
                  </select>
                  {receiptPayment.proofImageDataUrl && (
                    <label
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border rounded-lg cursor-pointer select-none"
                      style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                    >
                      <input
                        type="checkbox"
                        checked={includeProofInReceipt}
                        onChange={(e) => setIncludeProofInReceipt(e.target.checked)}
                      />
                      <span>Include Transaction Proof</span>
                    </label>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(receiptExporting)}
                    onClick={() => handleReceiptPdfAction('download')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer hover:bg-slate-500/10 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{receiptExporting === 'download' ? 'PDF...' : 'Download PDF'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(receiptExporting)}
                    onClick={() => handleReceiptPdfAction('whatsapp')}
                    title="Download PDF & share on WhatsApp"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{receiptExporting === 'whatsapp' ? 'Preparing...' : 'WhatsApp (PDF)'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(receiptExporting)}
                    onClick={() => handleReceiptPdfAction('email')}
                    title="Download PDF & share via Email"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer hover:bg-blue-500/10 text-blue-600 dark:text-blue-400 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{receiptExporting === 'email' ? 'Preparing...' : 'Email (PDF)'}</span>
                  </button>

                  {supportsFileShare && (
                    <button
                      type="button"
                      disabled={Boolean(receiptExporting)}
                      onClick={() => handleReceiptPdfAction('native')}
                      title="Share PDF file directly via system share sheet"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer hover:bg-slate-500/10 disabled:opacity-50"
                      style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{receiptExporting === 'native' ? 'Preparing...' : 'Share PDF'}</span>
                    </button>
                  )}

                  <button type="button" onClick={() => window.print()} className="btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold cursor-pointer">
                    <Printer className="w-4 h-4" /> Print
                  </button>
                </div>
              </div>
              {receiptPdfNotice && (
                <div className="no-print px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>{receiptPdfNotice.filename}</strong> downloaded &amp; ready.
                    {receiptPdfNotice.pdfUrl ? ' Direct PDF link included in message.' : ' Attach it from Downloads.'}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {receiptPdfNotice.pdfUrl && (
                      <>
                        <a
                          href={receiptPdfNotice.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-0.5 border border-emerald-600/40 rounded font-semibold hover:bg-emerald-500/15"
                        >
                          Open PDF
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(receiptPdfNotice.pdfUrl);
                            pushToast('PDF link copied');
                          }}
                          className="px-2 py-0.5 border border-emerald-600/40 rounded font-semibold cursor-pointer hover:bg-emerald-500/15"
                        >
                          Copy Link
                        </button>
                      </>
                    )}
                    <button type="button" onClick={() => setReceiptPdfNotice(null)} className="px-1.5 py-0.5 opacity-70 hover:opacity-100 cursor-pointer">✕</button>
                  </div>
                </div>
              )}
              <div ref={receiptContainerRef} className="modal-print-body print-scroll-reset bg-slate-200/75 dark:bg-slate-950/70 p-4 rounded-xl overflow-auto">
                <PaymentReceiptRenderer
                  payment={receiptPayment}
                  party={receiptParty}
                  business={business}
                  paperSize={receiptPaper}
                  includeProof={includeProofInReceipt}
                />
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
