import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowRightLeft, Ban, CheckCircle, Eye, EyeOff, IndianRupee, Plus, Printer, Trash2, TrendingUp } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import Modal from '../components/Common/Modal';
import SubmitButton from '../components/Common/SubmitButton';
import PrintModal from '../components/Invoice/PrintModal';
import { useAsyncSubmit } from '../hooks/useAsyncSubmit';
import { formatCurrency, formatDate, INDIAN_STATES, toInputDate } from '../utils/format';

const TYPE_META = {
  sales: { title: 'Sales Invoices', singular: 'Sales Invoice', perm: 'sales', partyFilter: 'customer', btn: 'New Sales Invoice' },
  estimate: { title: 'Estimates / Quotations', singular: 'Estimate', perm: 'estimates', partyFilter: 'customer', btn: 'New Estimate' },
  credit_note: { title: 'Credit Notes (Sales Return)', singular: 'Credit Note', perm: 'creditNotes', partyFilter: 'customer', btn: 'New Credit Note' },
  purchase: { title: 'Purchase Bills', singular: 'Purchase Bill', perm: 'purchases', partyFilter: 'supplier', btn: 'New Purchase Bill' },
  debit_note: { title: 'Debit Notes (Purchase Return)', singular: 'Debit Note', perm: 'debitNotes', partyFilter: 'supplier', btn: 'New Debit Note' },
};

const emptyLine = (defaultWh = '') => ({
  category: '',
  itemId: '',
  hasSerial: false,
  serialNo: '',
  unit: '',
  qty: 1,
  rate: 0,
  discountPercent: 0,
  gstRate: 18,
  taxInclusive: false,
  warehouseId: defaultWh,
});

export default function VouchersPage({ voucherType }) {
  const meta = TYPE_META[voucherType];
  const { can } = useAuth();
  const { publicBusiness } = useSettings();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const sym = publicBusiness?.currencySymbol || '₹';

  const [rows, setRows] = useState([]);
  const [parties, setParties] = useState([]);
  const [items, setItems] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [quickPartyOpen, setQuickPartyOpen] = useState(false);
  const [quickPartyForm, setQuickPartyForm] = useState({
    name: '',
    partyType: meta.partyFilter,
    gstRegistrationType: 'unregistered',
    gstin: '',
    phone: '',
    stateCode: '27',
    stateName: 'Maharashtra',
    billingAddress: '',
  });
  const [printVoucher, setPrintVoucher] = useState(null);
  const [saving, runSaveVoucher] = useAsyncSubmit();
  const [savingQuickParty, runSaveQuickParty] = useAsyncSubmit();
  const [showProfitBox, setShowProfitBox] = useState(true);

  const draftKey = `bms_draft_${voucherType}`;
  const defaultWhId = warehouses.find((w) => w.isDefault)?._id || warehouses[0]?._id || '';

  const [form, setForm] = useState({
    date: toInputDate(),
    partyId: '',
    placeOfSupplyCode: '27',
    placeOfSupplyName: 'Maharashtra',
    poNumber: '',
    transportType: '',
    transportName: '',
    transportNumber: '',
    additionalChargesLabel: 'Delivery Charges',
    additionalCharges: 0,
    additionalChargesGstRate: 0,
    isReverseCharge: false,
    ewayBillNo: '',
    isReceived: false,
    receivedAmount: 0,
    paymentMode: 'cash',
    notes: '',
    items: [emptyLine()],
  });

  const loadData = useCallback(async () => {
    try {
      const [vRes, pRes, iRes, wRes] = await Promise.all([
        api.get(`/api/vouchers?type=${voucherType}`),
        api.get(`/api/parties?type=${meta.partyFilter}`),
        api.get('/api/items'),
        api.get('/api/warehouses'),
      ]);
      setRows(vRes.vouchers || []);
      setParties(pRes.parties || []);
      setItems(iRes.items || []);
      setWarehouses(wRes.warehouses || []);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [voucherType, meta.partyFilter, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (searchParams.get('new') === '1' && can(meta.perm, 'create')) {
      openCreateModal();
      setSearchParams({});
    }
  }, [searchParams]);

  const openCreateModal = () => {
    const saved = localStorage.getItem(draftKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const validParty = parties.some((p) => String(p._id) === String(parsed.partyId));
        const fallbackParty = parties[0];
        const itemsList =
          Array.isArray(parsed.items) && parsed.items.length > 0
            ? parsed.items.map((l) => {
                const dbIt = items.find((x) => String(x._id) === String(l.itemId));
                return {
                  ...emptyLine(defaultWhId),
                  ...l,
                  category: l.category || '',
                  hasSerial: Boolean(l.hasSerial ?? l.serialNo),
                  serialNo: l.serialNo || '',
                  unit: l.unit || dbIt?.primaryUnit || '',
                  taxInclusive: l.taxInclusive ?? Boolean(dbIt?.taxInclusive),
                };
              })
            : [emptyLine(defaultWhId)];
        if (itemsList[itemsList.length - 1]?.itemId) {
          itemsList.push(emptyLine(defaultWhId));
        }
        setForm({
          ...parsed,
          partyId: validParty ? parsed.partyId : fallbackParty?._id || '',
          placeOfSupplyCode: validParty
            ? parsed.placeOfSupplyCode
            : fallbackParty?.stateCode || publicBusiness?.stateCode || '27',
          placeOfSupplyName: validParty
            ? parsed.placeOfSupplyName
            : fallbackParty?.stateName || publicBusiness?.stateName || 'Maharashtra',
          items: itemsList,
        });
        setModalOpen(true);
        return;
      } catch {
        // ignore bad draft
      }
    }
    setForm({
      date: toInputDate(),
      partyId: parties[0]?._id || '',
      placeOfSupplyCode: parties[0]?.stateCode || publicBusiness?.stateCode || '27',
      placeOfSupplyName: parties[0]?.stateName || publicBusiness?.stateName || 'Maharashtra',
      poNumber: '',
      transportType: '',
      transportName: '',
      transportNumber: '',
      additionalChargesLabel: 'Delivery Charges',
      additionalCharges: 0,
      additionalChargesGstRate: 0,
      isReverseCharge: false,
      ewayBillNo: '',
      isReceived: false,
      receivedAmount: 0,
      paymentMode: 'cash',
      notes: '',
      items: [emptyLine(defaultWhId)],
    });
    setModalOpen(true);
  };

  useEffect(() => {
    if (modalOpen) {
      localStorage.setItem(draftKey, JSON.stringify(form));
    }
  }, [form, modalOpen, draftKey]);

  const handlePartyChange = (partyId) => {
    if (partyId === '__ADD_NEW__') {
      setQuickPartyForm({
        name: '',
        partyType: meta.partyFilter,
        gstRegistrationType: 'unregistered',
        gstin: '',
        phone: '',
        stateCode: publicBusiness?.stateCode || '27',
        stateName: publicBusiness?.stateName || 'Maharashtra',
        billingAddress: '',
      });
      setQuickPartyOpen(true);
      return;
    }
    const p = parties.find((x) => x._id === partyId);
    setForm((prev) => ({
      ...prev,
      partyId,
      placeOfSupplyCode: p?.stateCode || prev.placeOfSupplyCode,
      placeOfSupplyName: p?.stateName || prev.placeOfSupplyName,
    }));
  };

  const handleQuickPartySave = async (e) => {
    e.preventDefault();
    await runSaveQuickParty(async () => {
      try {
        const res = await api.post('/api/parties', quickPartyForm);
        const created = res.party;
        setParties((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        setForm((prev) => ({
          ...prev,
          partyId: created._id,
          placeOfSupplyCode: created.stateCode || prev.placeOfSupplyCode,
          placeOfSupplyName: created.stateName || prev.placeOfSupplyName,
        }));
        setQuickPartyOpen(false);
        pushToast(`Added party "${created.name}"`);
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const itemCategories = useMemo(() => {
    const cats = new Set();
    for (const it of items) {
      cats.add(it.category || 'General');
    }
    return Array.from(cats).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const handleLineCategoryChange = (idx, nextCategory) => {
    setForm((prev) => {
      const next = [...prev.items];
      const line = next[idx];
      const currentItem = items.find((x) => x._id === line?.itemId);
      const matchesCategory = !nextCategory || (currentItem?.category || 'General') === nextCategory;
      next[idx] = {
        ...line,
        category: nextCategory,
        ...(matchesCategory
          ? {}
          : {
              itemId: '',
              hasSerial: false,
              serialNo: '',
              unit: '',
              rate: 0,
            }),
      };
      return { ...prev, items: next };
    });
  };

  const handleLineItemChange = (idx, itemId) => {
    const it = items.find((x) => x._id === itemId);
    const isPurchaseSide = voucherType === 'purchase' || voucherType === 'debit_note';
    const baseRate = it ? (isPurchaseSide ? it.purchasePrice : it.salePrice) : 0;

    setForm((prev) => {
      const next = [...prev.items];
      next[idx] = {
        ...next[idx],
        itemId,
        unit: it?.primaryUnit || 'PCS',
        rate: baseRate,
        gstRate: it?.gstRate ?? 18,
        taxInclusive: Boolean(it?.taxInclusive),
        warehouseId: next[idx].warehouseId || defaultWhId,
      };
      // Automatically ensure a trailing blank row for effortless item entry
      if (next[next.length - 1]?.itemId) {
        next.push(emptyLine(defaultWhId));
      }
      // Collapse duplicate trailing empty rows down to one
      while (next.length > 1 && !next[next.length - 1].itemId && !next[next.length - 2].itemId) {
        next.pop();
      }
      return { ...prev, items: next };
    });
  };

  const handleLineUnitChange = (idx, nextUnit) => {
    setForm((prev) => {
      const next = [...prev.items];
      const line = next[idx];
      const it = items.find((x) => x._id === line?.itemId);
      if (!line || !it) return prev;

      const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
      const conv = Math.max(1, Number(it.conversionRate || 1));
      const wasSec = it.secondaryUnit && line.unit === it.secondaryUnit && conv > 1;
      const willBeSec = it.secondaryUnit && nextUnit === it.secondaryUnit && conv > 1;
      const isSecToBase = (it.conversionType || 'sec_to_base') === 'sec_to_base';

      let nextRate = Number(line.rate || 0);
      if (!wasSec && willBeSec) {
        nextRate = isSecToBase ? r2(nextRate * conv) : r2(nextRate / conv);
      } else if (wasSec && !willBeSec) {
        nextRate = isSecToBase ? r2(nextRate / conv) : r2(nextRate * conv);
      }

      next[idx] = { ...line, unit: nextUnit, rate: nextRate };
      return { ...prev, items: next };
    });
  };

  const previewTotals = useMemo(() => {
    const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
    const enableGst = publicBusiness?.enableGst !== false;
    const homeState = publicBusiness?.stateCode || '27';
    const isInterState = enableGst && form.placeOfSupplyCode !== homeState;

    let taxable = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    let totalCost = 0;
    let inputTax = 0;

    for (const l of form.items) {
      if (!l.itemId) continue;
      const qtyNum = Number(l.qty || 0);
      const gross = r2(qtyNum * Number(l.rate || 0));
      const disc = r2((gross * Number(l.discountPercent || 0)) / 100);
      const net = r2(Math.max(0, gross - disc));
      const rate = enableGst ? Number(l.gstRate || 0) : 0;
      const isIncl = Boolean(l.taxInclusive);
      const taxableLine = enableGst && rate > 0 && isIncl ? r2(net / (1 + rate / 100)) : net;
      const taxAmt = enableGst && rate > 0 ? (isIncl ? r2(net - taxableLine) : r2((taxableLine * rate) / 100)) : 0;

      const dbItem = items.find((x) => x._id === l.itemId);
      const conv = Math.max(1, Number(dbItem?.conversionRate || 1));
      const isSecUnit = Boolean(dbItem?.secondaryUnit && l.unit === dbItem.secondaryUnit && conv > 1);
      const isSecToBase = (dbItem?.conversionType || 'sec_to_base') === 'sec_to_base';
      const qtyInBase = isSecUnit ? (isSecToBase ? qtyNum * conv : qtyNum / conv) : qtyNum;
      const costGstRate = enableGst ? Number(dbItem?.gstRate ?? l.gstRate ?? 0) : 0;
      const rawPurchaseCost = r2(qtyInBase * Number(dbItem?.purchasePrice || 0));
      const exTaxCost =
        enableGst && dbItem?.taxInclusive && costGstRate > 0
          ? r2(rawPurchaseCost / (1 + costGstRate / 100))
          : rawPurchaseCost;
      const lineInputTax =
        enableGst && costGstRate > 0
          ? dbItem?.taxInclusive
            ? r2(rawPurchaseCost - exTaxCost)
            : r2((exTaxCost * costGstRate) / 100)
          : 0;
      totalCost = r2(totalCost + exTaxCost);
      inputTax = r2(inputTax + lineInputTax);

      taxable = r2(taxable + taxableLine);
      if (taxAmt > 0) {
        if (isInterState) {
          igst = r2(igst + taxAmt);
        } else {
          const half = r2(taxAmt / 2);
          cgst = r2(cgst + half);
          sgst = r2(sgst + (taxAmt - half));
        }
      }
    }

    const charges = r2(Number(form.additionalCharges || 0));
    const chargeGstRate = enableGst ? Number(form.additionalChargesGstRate || 0) : 0;
    const chargeTax = charges > 0 && chargeGstRate > 0 ? r2((charges * chargeGstRate) / 100) : 0;
    if (chargeTax > 0) {
      if (isInterState) {
        igst = r2(igst + chargeTax);
      } else {
        const half = r2(chargeTax / 2);
        cgst = r2(cgst + half);
        sgst = r2(sgst + (chargeTax - half));
      }
    }
    const tax = r2(cgst + sgst + igst);
    const preRound = r2(taxable + tax + charges);
    const grand = publicBusiness?.enableAutoRoundOff !== false ? Math.round(preRound) : preRound;
    const roundOff = r2(grand - preRound);
    const billProfit = r2(taxable - totalCost);
    const profitMarginPct = taxable > 0 ? r2((billProfit / taxable) * 100) : 0;
    const netTaxPayable = r2(tax - inputTax);

    return {
      isInterState,
      taxable,
      cgst,
      sgst,
      igst,
      tax,
      roundOff,
      grand,
      totalCost,
      inputTax,
      billProfit,
      profitMarginPct,
      netTaxPayable,
    };
  }, [form, items, publicBusiness]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validItems = form.items.filter((i) => i.itemId && Number(i.qty) > 0);
    if (!form.partyId || validItems.length === 0) {
      return pushToast('Select a party and at least one item', 'error');
    }
    await runSaveVoucher(async () => {
      try {
        const res = await api.post('/api/vouchers', {
          voucherType,
          date: form.date,
          partyId: form.partyId,
          placeOfSupplyCode: form.placeOfSupplyCode,
          placeOfSupplyName: form.placeOfSupplyName,
          poNumber: form.poNumber,
          transportType: form.transportType || '',
          transportName: form.transportName || '',
          transportNumber: form.transportNumber || '',
          taxMode: 'exclusive',
          additionalChargesLabel: form.additionalChargesLabel || 'Delivery Charges',
          additionalCharges: Number(form.additionalCharges || 0),
          additionalChargesGstRate: Number(form.additionalChargesGstRate || 0),
          isReverseCharge: Boolean(form.isReverseCharge),
          ewayBillNo: form.ewayBillNo || '',
          receivedAmount: voucherType === 'purchase' ? Number(form.receivedAmount || 0) : 0,
          paymentMode: form.paymentMode || 'cash',
          notes: form.notes,
          items: validItems.map((l) => ({
            itemId: l.itemId,
            serialNo: l.hasSerial ? String(l.serialNo || '').trim() : '',
            unit: l.unit || undefined,
            warehouseId: l.warehouseId || null,
            qty: Number(l.qty),
            rate: Number(l.rate),
            discountPercent: Number(l.discountPercent || 0),
            gstRate: Number(l.gstRate || 0),
            taxInclusive: Boolean(l.taxInclusive),
          })),
        });
        localStorage.removeItem(draftKey);
        setModalOpen(false);
        pushToast(`${meta.singular} saved successfully`);
        loadData();
        if (res?.voucher) {
          setPrintVoucher(res.voucher);
        }
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleConvertEstimate = async (row) => {
    try {
      const res = await api.post(`/api/vouchers/${row._id}/convert-to-sale`);
      pushToast(`Converted to Sales Invoice ${res.voucher.voucherNo}`);
      loadData();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleApprove = async (row) => {
    try {
      await api.post(`/api/vouchers/${row._id}/approve`);
      pushToast(`Approved ${row.voucherNo}`);
      loadData();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleCancel = async (row) => {
    if (!window.confirm(`Cancel ${row.voucherNo}? This will reverse stock and accounting entries.`)) return;
    try {
      await api.post(`/api/vouchers/${row._id}/cancel`);
      pushToast(`Cancelled ${row.voucherNo}`);
      loadData();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const gstEnabled = publicBusiness?.enableGst !== false;
  const isPurchaseSide = voucherType === 'purchase' || voucherType === 'debit_note';
  const partyLabel = meta.partyFilter === 'supplier' ? 'Supplier *' : 'Customer *';

  const columns = [
    { key: 'voucherNo', label: 'Voucher No', width: 130 },
    { key: 'date', label: 'Date', width: 110, accessor: (r) => formatDate(r.date) },
    { key: 'partyName', label: meta.partyFilter === 'supplier' ? 'Supplier Name' : 'Party Name', width: 200 },
    { key: 'placeOfSupplyName', label: 'Place of Supply', width: 130 },
    { key: 'taxableTotal', label: 'Taxable', align: 'right', width: 110, render: (r) => formatCurrency(r.taxableTotal, sym) },
    ...(gstEnabled
      ? [
          { key: 'cgstTotal', label: 'CGST', align: 'right', width: 95, render: (r) => (r.cgstTotal > 0 ? formatCurrency(r.cgstTotal, sym) : '-') },
          { key: 'sgstTotal', label: 'SGST', align: 'right', width: 95, render: (r) => (r.sgstTotal > 0 ? formatCurrency(r.sgstTotal, sym) : '-') },
          { key: 'igstTotal', label: 'IGST', align: 'right', width: 95, render: (r) => (r.igstTotal > 0 ? formatCurrency(r.igstTotal, sym) : '-') },
        ]
      : []),
    { key: 'grandTotal', label: 'Grand Total', align: 'right', width: 120, render: (r) => <strong>{formatCurrency(r.grandTotal, sym)}</strong> },
    ...(voucherType !== 'estimate'
      ? [
          { key: 'balanceAmount', label: 'Balance', align: 'right', width: 110, render: (r) => formatCurrency(r.balanceAmount, sym) },
          {
            key: 'paymentStatus',
            label: 'Payment',
            width: 95,
            render: (r) => (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                  r.paymentStatus === 'paid'
                    ? 'bg-emerald-500/15 text-emerald-600'
                    : r.paymentStatus === 'partial'
                    ? 'bg-amber-500/15 text-amber-600'
                    : r.paymentStatus === 'unpaid'
                    ? 'bg-red-500/15 text-red-500'
                    : 'bg-slate-500/15 text-slate-500'
                }`}
              >
                {r.paymentStatus}
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'status',
      label: 'Status',
      width: 115,
      render: (r) => (
        <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-500/10">
          {r.status}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 170,
      sortable: false,
      filterable: false,
      exportable: false,
      render: (r) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPrintVoucher(r)}
            title="Print A4 Invoice"
            className="p-1 rounded hover:bg-blue-500/15 text-blue-600 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
          {(voucherType === 'sales' || voucherType === 'purchase') &&
            r.status === 'posted' &&
            r.balanceAmount > 0 &&
            can('payments', 'create') && (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/payments?type=${voucherType === 'purchase' ? 'payment_out' : 'payment_in'}&partyId=${r.partyId}&voucherId=${r._id}&amount=${r.balanceAmount}`
                  )
                }
                title={voucherType === 'purchase' ? 'Pay Purchase Bill' : 'Receive Payment for this Sales Invoice'}
                className="p-1 rounded hover:bg-emerald-500/15 text-emerald-600 cursor-pointer"
              >
                <IndianRupee className="w-3.5 h-3.5" />
              </button>
            )}
          {voucherType === 'estimate' && r.status === 'posted' && can('sales', 'create') && (
            <button
              type="button"
              onClick={() => handleConvertEstimate(r)}
              title="Convert to Sales Invoice"
              className="p-1 rounded hover:bg-emerald-500/15 text-emerald-600 cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
            </button>
          )}
          {r.status === 'pending_approval' && can(meta.perm, 'approve') && (
            <button
              type="button"
              onClick={() => handleApprove(r)}
              title="Approve Voucher"
              className="p-1 rounded hover:bg-emerald-500/15 text-emerald-600 cursor-pointer"
            >
              <CheckCircle className="w-3.5 h-3.5" />
            </button>
          )}
          {r.status !== 'cancelled' && can(meta.perm, 'delete') && (
            <button
              type="button"
              onClick={() => handleCancel(r)}
              title="Cancel Voucher"
              className="p-1 rounded hover:bg-red-500/15 text-red-500 cursor-pointer"
            >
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
          <h1 className="text-xl font-bold">{meta.title}</h1>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Google Sheets register with automatic Tally double-entry & GST posting
          </p>
        </div>
        {can(meta.perm, 'create') && (
          <button
            type="button"
            data-shortcut-new="true"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-md cursor-pointer"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            <Plus className="w-4 h-4" />
            {meta.btn}
          </button>
        )}
      </div>

      <SheetGrid
        title={meta.title}
        data={rows}
        columns={columns}
        exportFilename={voucherType}
        canExport={can(meta.perm, 'export')}
      />

      {/* Multi-line Voucher Creation Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={meta.btn} subtitle="Auto-calculates CGST/SGST vs IGST, Base/Sec units & updates stock" size="xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3.5 rounded-xl border bg-slate-500/[0.03] space-y-3" style={{ borderColor: 'var(--color-border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider opacity-70">Party &amp; Billing Details</span>
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-primary) 12%, transparent)',
                  color: 'var(--color-primary)',
                }}
              >
                {form.placeOfSupplyCode === publicBusiness?.stateCode ? 'Intra-State (CGST + SGST)' : 'Inter-State (IGST)'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">{partyLabel}</label>
              <div className="flex gap-1.5">
                <select
                  required
                  value={form.partyId}
                  onChange={(e) => handlePartyChange(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 text-sm border rounded-md bg-transparent"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <option value="">-- Select Party --</option>
                  {can('parties', 'create') && (
                    <option value="__ADD_NEW__">+ Add New Party...</option>
                  )}
                  {parties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.stateName})
                    </option>
                  ))}
                </select>
                {can('parties', 'create') && (
                  <button
                    type="button"
                    onClick={() => handlePartyChange('__ADD_NEW__')}
                    title="Quick Add New Party"
                    className="px-2.5 py-1.5 text-xs font-semibold border rounded-md hover:bg-slate-500/10 cursor-pointer shrink-0"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    + Add
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Date *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-sm border rounded-md bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Place of Supply</label>
              <select
                value={form.placeOfSupplyCode}
                onChange={(e) => {
                  const st = INDIAN_STATES.find((s) => s.code === e.target.value);
                  setForm((p) => ({
                    ...p,
                    placeOfSupplyCode: e.target.value,
                    placeOfSupplyName: st?.name || p.placeOfSupplyName,
                  }));
                }}
                className="w-full px-2.5 py-1.5 text-sm border rounded-md bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{isPurchaseSide ? 'Supplier Bill / Ref No' : 'PO / Ref No'}</label>
              <input
                type="text"
                value={form.poNumber}
                onChange={(e) => setForm((p) => ({ ...p, poNumber: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-sm border rounded-md bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Transport Type</label>
              <select
                value={form.transportType || ''}
                onChange={(e) => setForm((p) => ({ ...p, transportType: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-sm border rounded-md bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <option value="">None / Self Pickup</option>
                <option value="Road">Road / Truck / Tempo</option>
                <option value="Courier">Courier / Parcel</option>
                <option value="Rail">Railways</option>
                <option value="Air">Air Cargo</option>
                <option value="Ship">Ship / Sea</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Transporter Name</label>
              <input
                type="text"
                placeholder="e.g. BlueDart, VRL Logistics"
                value={form.transportName || ''}
                onChange={(e) => setForm((p) => ({ ...p, transportName: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-sm border rounded-md bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Vehicle / LR / Tracking No</label>
              <input
                type="text"
                placeholder="e.g. MH-02-AB-1234 / LR-990"
                value={form.transportNumber || ''}
                onChange={(e) => setForm((p) => ({ ...p, transportNumber: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-sm border rounded-md bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              />
            </div>
          </div>
          </div>

          {/* Line Items */}
          <div className="border rounded-xl overflow-x-auto shadow-xs" style={{ borderColor: 'var(--color-border)' }}>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-slate-500/[0.06] text-left font-semibold" style={{ borderColor: 'var(--color-border)' }}>
                  <th className="p-2.5 w-28">S/N &amp; Cat.</th>
                  <th className="p-2">Item</th>
                  {publicBusiness?.enableMultiWarehouse && voucherType !== 'sales' && <th className="p-2">Warehouse</th>}
                  <th className="p-2 w-20 text-right">Qty</th>
                  <th className="p-2 w-32 text-center">Unit</th>
                  <th className="p-2 w-24 text-right">Rate</th>
                  <th className="p-2 w-16 text-right">Disc %</th>
                  {publicBusiness?.enableGst !== false && (
                    <>
                      <th className="p-2 w-16 text-right">GST %</th>
                      {previewTotals.isInterState ? (
                        <th className="p-2 w-24 text-right">IGST</th>
                      ) : (
                        <>
                          <th className="p-2 w-24 text-right">CGST</th>
                          <th className="p-2 w-24 text-right">SGST</th>
                        </>
                      )}
                    </>
                  )}
                  <th className="p-2 w-28 text-right">Amount</th>
                  <th className="p-2 w-10"></th>
                </tr>
              </thead>
              <tbody>
                {form.items.map((line, idx) => {
                  const dbIt = items.find((x) => x._id === line.itemId);
                  const rowItems = line.category
                    ? items.filter((it) => (it.category || 'General') === line.category)
                    : items;
                  const baseUnit = dbIt?.primaryUnit || line.unit || 'PCS';
                  const hasSecUnit = Boolean(
                    dbIt?.secondaryUnit && dbIt.secondaryUnit.trim() !== '' && dbIt.secondaryUnit !== baseUnit
                  );
                  const convRate = Math.max(1, Number(dbIt?.conversionRate || 1));
                  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
                  const gross = r2(Number(line.qty || 0) * Number(line.rate || 0));
                  const disc = r2((gross * Number(line.discountPercent || 0)) / 100);
                  const net = r2(Math.max(0, gross - disc));
                  const gstPct = publicBusiness?.enableGst === false ? 0 : Number(line.gstRate || 0);
                  const isIncl = Boolean(line.taxInclusive);
                  const taxableLine = gstPct > 0 && isIncl ? r2(net / (1 + gstPct / 100)) : net;
                  const taxAmt = gstPct > 0 ? (isIncl ? r2(net - taxableLine) : r2((taxableLine * gstPct) / 100)) : 0;
                  const halfTax = r2(taxAmt / 2);
                  const otherHalfTax = r2(taxAmt - halfTax);
                  const amt = r2(taxableLine + taxAmt);
                  return (
                    <tr key={idx} className="border-b align-top" style={{ borderColor: 'var(--color-border)' }}>
                      <td className="p-1.5 w-28">
                        <div className="flex items-center gap-1.5">
                          <label className="inline-flex items-center gap-0.5 cursor-pointer shrink-0" title="Add Serial Number (S/N) under item">
                            <input
                              type="checkbox"
                              aria-label="Add Serial Number (S/N)"
                              checked={Boolean(line.hasSerial)}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setForm((p) => {
                                  const next = [...p.items];
                                  next[idx] = {
                                    ...next[idx],
                                    hasSerial: checked,
                                    serialNo: checked ? next[idx].serialNo || '' : '',
                                  };
                                  return { ...p, items: next };
                                });
                              }}
                              className="accent-blue-600 cursor-pointer"
                            />
                            <span className="text-[9.5px] font-bold opacity-65">S/N</span>
                          </label>
                          <select
                            aria-label="Category filter"
                            value={line.category || ''}
                            onChange={(e) => handleLineCategoryChange(idx, e.target.value)}
                            className="w-16 px-1 py-1 border rounded bg-transparent text-[11px]"
                            style={{ borderColor: 'var(--color-border)' }}
                          >
                            <option value="">All</option>
                            {itemCategories.map((cat) => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="p-1.5 min-w-[210px]">
                        <select
                          value={line.itemId}
                          onChange={(e) => handleLineItemChange(idx, e.target.value)}
                          className="w-full px-2 py-1 border rounded bg-transparent"
                          style={{ borderColor: 'var(--color-border)' }}
                        >
                          <option value="">{idx === form.items.length - 1 ? '+ Select Item (auto-adds row)...' : 'Select Item...'}</option>
                          {rowItems.map((it) => (
                            <option key={it._id} value={it._id}>
                              {it.name} {it.itemType === 'product' ? `(Stk: ${it.currentStock})` : '(Service)'}
                            </option>
                          ))}
                        </select>
                        {line.hasSerial && (
                          <input
                            type="text"
                            placeholder="Enter Serial No. / IMEI..."
                            value={line.serialNo || ''}
                            onChange={(e) => {
                              const v = e.target.value;
                              setForm((p) => {
                                const next = [...p.items];
                                next[idx] = { ...next[idx], serialNo: v };
                                return { ...p, items: next };
                              });
                            }}
                            className="mt-1 w-full px-2 py-1 text-[11px] border rounded bg-transparent font-mono"
                            style={{ borderColor: 'var(--color-border)' }}
                          />
                        )}
                      </td>
                      {publicBusiness?.enableMultiWarehouse && voucherType !== 'sales' && (
                        <td className="p-1.5 min-w-[130px]">
                          <select
                            value={line.warehouseId || defaultWhId}
                            onChange={(e) => {
                              const v = e.target.value;
                              setForm((p) => {
                                const next = [...p.items];
                                next[idx] = { ...next[idx], warehouseId: v };
                                return { ...p, items: next };
                              });
                            }}
                            className="w-full px-2 py-1 border rounded bg-transparent"
                            style={{ borderColor: 'var(--color-border)' }}
                          >
                            {warehouses.map((w) => (
                              <option key={w._id} value={w._id}>{w.name}</option>
                            ))}
                          </select>
                        </td>
                      )}
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          min="0.01"
                          value={line.qty}
                          onChange={(e) => {
                            const v = e.target.value;
                            setForm((p) => {
                              const next = [...p.items];
                              next[idx] = { ...next[idx], qty: v };
                              return { ...p, items: next };
                            });
                          }}
                          className="w-full px-2 py-1 border rounded text-right bg-transparent"
                          style={{ borderColor: 'var(--color-border)' }}
                        />
                      </td>
                      <td className="p-1.5 text-center">
                        {line.itemId ? (
                          <div className="space-y-0.5">
                            <select
                              value={line.unit || baseUnit}
                              onChange={(e) => handleLineUnitChange(idx, e.target.value)}
                              aria-label="Unit"
                              className="w-full px-1.5 py-1 border rounded bg-transparent text-[11px]"
                              style={{ borderColor: 'var(--color-border)' }}
                            >
                              <option value={baseUnit}>{baseUnit} (Base)</option>
                              {hasSecUnit && (
                                <option value={dbIt.secondaryUnit}>
                                  {dbIt.secondaryUnit} (Sec)
                                </option>
                              )}
                            </select>
                            {hasSecUnit && convRate > 1 && (
                              <div className="text-[9.5px] opacity-65">
                                1 {dbIt.secondaryUnit} = {convRate} {baseUnit}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] opacity-50">-</span>
                        )}
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={line.rate}
                          onChange={(e) => {
                            const v = e.target.value;
                            setForm((p) => {
                              const next = [...p.items];
                              next[idx] = { ...next[idx], rate: v };
                              return { ...p, items: next };
                            });
                          }}
                          className="w-full px-2 py-1 border rounded text-right bg-transparent"
                          style={{ borderColor: 'var(--color-border)' }}
                        />
                        {line.itemId && line.taxInclusive && (
                          <div className="text-[9.5px] text-right text-blue-600 font-medium">Incl. Tax</div>
                        )}
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          max="100"
                          value={line.discountPercent}
                          onChange={(e) => {
                            const v = e.target.value;
                            setForm((p) => {
                              const next = [...p.items];
                              next[idx] = { ...next[idx], discountPercent: v };
                              return { ...p, items: next };
                            });
                          }}
                          className="w-full px-2 py-1 border rounded text-right bg-transparent"
                          style={{ borderColor: 'var(--color-border)' }}
                        />
                      </td>
                      {publicBusiness?.enableGst !== false && (
                        <>
                          <td className="p-1.5">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              max="28"
                              value={line.gstRate}
                              onChange={(e) => {
                                const v = e.target.value;
                                setForm((p) => {
                                  const next = [...p.items];
                                  next[idx] = { ...next[idx], gstRate: v };
                                  return { ...p, items: next };
                                });
                              }}
                              className="w-full px-1.5 py-1 border rounded text-right bg-transparent"
                              style={{ borderColor: 'var(--color-border)' }}
                            />
                          </td>
                          {previewTotals.isInterState ? (
                            <td className="p-1.5 text-right tabular-nums">
                              <div>{formatCurrency(taxAmt, sym)}</div>
                              <div className="text-[10px] opacity-60">{gstPct}%</div>
                            </td>
                          ) : (
                            <>
                              <td className="p-1.5 text-right tabular-nums">
                                <div>{formatCurrency(halfTax, sym)}</div>
                                <div className="text-[10px] opacity-60">{gstPct / 2}%</div>
                              </td>
                              <td className="p-1.5 text-right tabular-nums">
                                <div>{formatCurrency(otherHalfTax, sym)}</div>
                                <div className="text-[10px] opacity-60">{gstPct / 2}%</div>
                              </td>
                            </>
                          )}
                        </>
                      )}
                      <td className="p-1.5 text-right font-semibold">{formatCurrency(amt, sym)}</td>
                      <td className="p-1.5 text-center">
                        {line.itemId && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => {
                                const remaining = p.items.filter((_, i) => i !== idx);
                                if (remaining.length === 0 || remaining[remaining.length - 1].itemId) {
                                  remaining.push(emptyLine(defaultWhId));
                                }
                                return { ...p, items: remaining };
                              })
                            }
                            title="Remove row"
                            className="p-1 text-red-500 hover:bg-red-500/10 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="p-2 flex justify-between items-center bg-slate-500/5">
              <span className="text-[11px] opacity-70">
                Rows expand automatically when you select an item
              </span>
              <span className="text-xs opacity-70">
                Supply Type: {form.placeOfSupplyCode === publicBusiness?.stateCode ? 'Intra-State (CGST + SGST)' : 'Inter-State (IGST)'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-sm border rounded-md bg-transparent"
                  style={{ borderColor: 'var(--color-border)' }}
                />
              </div>

              {(voucherType === 'sales' || voucherType === 'estimate') && (
                <div
                  className="p-3 border rounded-md text-xs space-y-2 bg-slate-500/[0.04]"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Bill-Wise Profit &amp; Tax</span>
                      <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-slate-500/10 opacity-75">
                        Billing time only
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowProfitBox((v) => !v)}
                      title={showProfitBox ? 'Hide internal profit' : 'Show internal profit'}
                      className="p-1 rounded hover:bg-slate-500/15 cursor-pointer"
                    >
                      {showProfitBox ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {showProfitBox && (
                    <div className="space-y-1 pt-1 border-t" style={{ borderColor: 'var(--color-border)' }}>
                      <div className="flex justify-between">
                        <span className="opacity-75">Purchase Cost (Excl. Tax):</span>
                        <span className="font-medium tabular-nums">{formatCurrency(previewTotals.totalCost, sym)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-semibold">Estimated Bill Profit:</span>
                        <span className={`font-bold tabular-nums ${previewTotals.billProfit >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                          {formatCurrency(previewTotals.billProfit, sym)} ({previewTotals.profitMarginPct}%)
                        </span>
                      </div>
                      {publicBusiness?.enableGst !== false && (
                        <>
                          <div className="flex justify-between">
                            <span className="opacity-75">Output GST (on Sale):</span>
                            <span className="tabular-nums">{formatCurrency(previewTotals.tax, sym)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="opacity-75">Est. Input GST (on Cost):</span>
                            <span className="tabular-nums">{formatCurrency(previewTotals.inputTax, sym)}</span>
                          </div>
                          <div className="flex justify-between font-semibold">
                            <span>Net Tax Liability (Bill):</span>
                            <span className="text-amber-600 tabular-nums">{formatCurrency(previewTotals.netTaxPayable, sym)}</span>
                          </div>
                        </>
                      )}
                      <p className="text-[10px] opacity-60 pt-0.5">
                        Not added to invoice total &amp; hidden on printed PDF.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="p-3.5 border rounded-xl space-y-2 text-xs bg-slate-500/[0.025]" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex justify-between">
                <span>Taxable Subtotal:</span>
                <span className="font-medium">{formatCurrency(previewTotals.taxable, sym)}</span>
              </div>
              {publicBusiness?.enableGst !== false && (
                previewTotals.isInterState ? (
                  <div className="flex justify-between">
                    <span>IGST (Inter-State):</span>
                    <span className="font-medium">{formatCurrency(previewTotals.igst, sym)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span>CGST (Central GST):</span>
                      <span className="font-medium">{formatCurrency(previewTotals.cgst, sym)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>SGST (State GST):</span>
                      <span className="font-medium">{formatCurrency(previewTotals.sgst, sym)}</span>
                    </div>
                  </>
                )
              )}
              <div className="flex justify-between items-center gap-1.5">
                <input
                  type="text"
                  value={form.additionalChargesLabel ?? 'Delivery Charges'}
                  onChange={(e) => setForm((p) => ({ ...p, additionalChargesLabel: e.target.value }))}
                  placeholder="Charge Label (e.g. Delivery Charges)"
                  aria-label="Extra charge label"
                  className="flex-1 min-w-0 px-2 py-0.5 border rounded bg-transparent text-xs"
                  style={{ borderColor: 'var(--color-border)' }}
                />
                {publicBusiness?.enableGst !== false && (
                  <select
                    value={form.additionalChargesGstRate ?? 0}
                    onChange={(e) => setForm((p) => ({ ...p, additionalChargesGstRate: Number(e.target.value) }))}
                    aria-label="Delivery GST rate"
                    title="GST on Delivery Charges"
                    className="px-1.5 py-0.5 border rounded bg-transparent text-[11px]"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    {[0, 5, 12, 18, 28].map((r) => (
                      <option key={r} value={r}>{r}% GST</option>
                    ))}
                  </select>
                )}
                <input
                  type="number"
                  min="0"
                  value={form.additionalCharges}
                  onChange={(e) => setForm((p) => ({ ...p, additionalCharges: e.target.value }))}
                  className="w-20 px-2 py-0.5 border rounded text-right bg-transparent"
                  style={{ borderColor: 'var(--color-border)' }}
                />
              </div>
              {publicBusiness?.enableGst !== false && voucherType !== 'estimate' && (
                <label className="flex items-center justify-between text-[11px] pt-0.5 cursor-pointer select-none">
                  <span className="opacity-75">Tax Payable on Reverse Charge (RCM)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(form.isReverseCharge)}
                    onChange={(e) => setForm((p) => ({ ...p, isReverseCharge: e.target.checked }))}
                  />
                </label>
              )}
              {publicBusiness?.enableGst !== false && (voucherType === 'sales' || voucherType === 'purchase') && previewTotals.grand >= 50000 && (
                <div className="p-2 rounded border border-amber-500/40 bg-amber-500/10 text-[11px] space-y-1">
                  <p className="font-semibold text-amber-700 dark:text-amber-400">
                    E-Way Bill Required (Invoice ≥ ₹50,000)
                  </p>
                  <input
                    type="text"
                    placeholder="Enter 12-digit E-Way Bill No (optional)"
                    value={form.ewayBillNo || ''}
                    onChange={(e) => setForm((p) => ({ ...p, ewayBillNo: e.target.value }))}
                    className="w-full px-2 py-1 border rounded bg-transparent font-mono text-xs"
                    style={{ borderColor: 'var(--color-border)' }}
                  />
                </div>
              )}
              {previewTotals.roundOff !== 0 && (
                <div className="flex justify-between opacity-75">
                  <span>Round Off:</span>
                  <span>{previewTotals.roundOff > 0 ? '+' : ''}{previewTotals.roundOff.toFixed(2)}</span>
                </div>
              )}
              <div
                className="flex justify-between items-center text-base font-extrabold px-3 py-2 rounded-lg mt-1"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-primary) 12%, transparent)',
                  color: 'var(--color-primary)',
                }}
              >
                <span>Grand Total:</span>
                <span className="tabular-nums">{formatCurrency(previewTotals.grand, sym)}</span>
              </div>
              {voucherType === 'purchase' && (() => {
                const receivedVal = Math.min(previewTotals.grand, Math.max(0, Number(form.receivedAmount || 0)));
                const balanceVal = Math.max(0, Math.round((previewTotals.grand - receivedVal) * 100) / 100);
                const labelWord = 'Paid';
                return (
                  <div className="pt-2 mt-1.5 border-t space-y-2" style={{ borderColor: 'var(--color-border)' }}>
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 font-semibold cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(form.isReceived || receivedVal > 0)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setForm((p) => ({
                              ...p,
                              isReceived: checked,
                              receivedAmount: checked ? previewTotals.grand : 0,
                            }));
                          }}
                          className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                        />
                        <span>{labelWord}</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        {receivedVal > 0 && (
                          <select
                            value={form.paymentMode || 'cash'}
                            onChange={(e) => setForm((p) => ({ ...p, paymentMode: e.target.value }))}
                            aria-label="Payment mode"
                            className="px-2 py-0.5 border rounded bg-transparent text-[11px]"
                            style={{ borderColor: 'var(--color-border)' }}
                          >
                            <option value="cash">Cash</option>
                            <option value="upi">UPI</option>
                            <option value="bank">Bank</option>
                            <option value="card">Card</option>
                            <option value="cheque">Cheque</option>
                          </select>
                        )}
                        <input
                          type="number"
                          min="0"
                          max={previewTotals.grand}
                          step="any"
                          value={form.receivedAmount ?? 0}
                          onChange={(e) => {
                            const val = e.target.value;
                            setForm((p) => ({
                              ...p,
                              receivedAmount: val,
                              isReceived: Number(val) > 0,
                            }));
                          }}
                          aria-label={`${labelWord} amount`}
                          className="w-24 px-2 py-0.5 border rounded text-right bg-transparent font-semibold"
                          style={{ borderColor: 'var(--color-border)' }}
                        />
                      </div>
                    </div>
                    <div className="flex justify-between text-sm font-bold">
                      <span>Balance:</span>
                      <span className={balanceVal === 0 ? 'text-emerald-600' : 'text-amber-600'}>
                        {formatCurrency(balanceVal, sym)}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem(draftKey);
                setModalOpen(false);
              }}
              className="px-4 py-2 text-xs font-medium border rounded-md cursor-pointer"
              style={{ borderColor: 'var(--color-border)' }}
            >
              Discard Draft
            </button>
            <SubmitButton
              loading={saving}
              icon={Printer}
              className="px-5 py-2 text-xs"
            >
              Save &amp; Print {meta.singular}
            </SubmitButton>
          </div>
        </form>
      </Modal>

      <PrintModal
        open={Boolean(printVoucher)}
        onClose={() => setPrintVoucher(null)}
        voucher={printVoucher}
        party={parties.find((p) => String(p._id) === String(printVoucher?.partyId)) || null}
      />

      {/* Quick Add Party Modal from Invoice Dropdown */}
      <Modal open={quickPartyOpen} onClose={() => setQuickPartyOpen(false)} title="Quick Add Party" subtitle="Creates party and selects it in the current voucher" size="md">
        <form onSubmit={handleQuickPartySave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Party Name *</label>
            <input
              required
              autoFocus
              value={quickPartyForm.name}
              onChange={(e) => setQuickPartyForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Party Type</label>
            <select
              value={quickPartyForm.partyType}
              onChange={(e) => setQuickPartyForm((p) => ({ ...p, partyType: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <option value="customer">Customer</option>
              <option value="supplier">Supplier</option>
              <option value="both">Both</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input
              value={quickPartyForm.phone}
              onChange={(e) => setQuickPartyForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">GSTIN</label>
            <input
              value={quickPartyForm.gstin}
              onChange={(e) => setQuickPartyForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">GST Type</label>
            <select
              value={quickPartyForm.gstRegistrationType}
              onChange={(e) => setQuickPartyForm((p) => ({ ...p, gstRegistrationType: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <option value="unregistered">Unregistered</option>
              <option value="regular">Regular B2B</option>
              <option value="composition">Composition</option>
              <option value="consumer">Consumer (B2C)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">State</label>
            <select
              value={quickPartyForm.stateCode}
              onChange={(e) => {
                const st = INDIAN_STATES.find((s) => s.code === e.target.value);
                setQuickPartyForm((p) => ({ ...p, stateCode: e.target.value, stateName: st?.name || p.stateName }));
              }}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            >
              {INDIAN_STATES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code} - {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Billing Address</label>
            <input
              value={quickPartyForm.billingAddress}
              onChange={(e) => setQuickPartyForm((p) => ({ ...p, billingAddress: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" disabled={savingQuickParty} onClick={() => setQuickPartyOpen(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>
              Cancel
            </button>
            <SubmitButton loading={savingQuickParty}>
              Save &amp; Select Party
            </SubmitButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
