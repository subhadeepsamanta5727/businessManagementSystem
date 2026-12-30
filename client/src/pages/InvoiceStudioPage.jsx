import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Copy,
  FileText,
  Maximize2,
  Palette,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Common/Toast';
import A4InvoiceRenderer from '../components/Invoice/A4InvoiceRenderer';
import PreviewViewport from '../components/Invoice/PreviewViewport';
import { PageLoader } from '../components/Common/LoadingScreen';

const BASE_ITEMS = [
  {
    itemName: 'Dell UltraSharp 27" 4K Monitor',
    serialNo: 'SN-DL27-9042, SN-DL27-9043',
    description: '3-Year Onsite Warranty',
    hsnSac: '8528',
    qty: 2,
    stockQty: 2,
    unit: 'PCS',
    rate: 34500,
    discountAmount: 1380,
    taxableAmount: 67620,
    gstRate: 18,
    cgstRate: 9,
    sgstRate: 9,
    cgstAmount: 6085.8,
    sgstAmount: 6085.8,
    igstAmount: 0,
    taxAmount: 12171.6,
    lineTotal: 79791.6,
  },
  {
    itemName: 'A4 Copier Paper (75 GSM)',
    description: '1 CTN = 10 REAM Pack',
    hsnSac: '4802',
    qty: 1,
    stockQty: 10,
    unit: 'CTN',
    rate: 3200,
    discountAmount: 0,
    taxableAmount: 3200,
    gstRate: 12,
    cgstRate: 6,
    sgstRate: 6,
    cgstAmount: 192,
    sgstAmount: 192,
    igstAmount: 0,
    taxAmount: 384,
    lineTotal: 3584,
  },
  {
    itemName: 'Logitech MX Master 3S Mouse',
    description: 'Graphite Wireless',
    hsnSac: '8471',
    qty: 4,
    stockQty: 4,
    unit: 'PCS',
    rate: 8900,
    discountAmount: 0,
    taxableAmount: 35600,
    gstRate: 18,
    cgstRate: 9,
    sgstRate: 9,
    cgstAmount: 3204,
    sgstAmount: 3204,
    igstAmount: 0,
    taxAmount: 6408,
    lineTotal: 42008,
  },
];

function buildSampleVouchers() {
  const now = new Date();
  const due = new Date(Date.now() + 15 * 86400000);

  const baseTaxable = BASE_ITEMS.reduce((s, x) => s + x.taxableAmount, 0);
  const baseTax = BASE_ITEMS.reduce((s, x) => s + x.taxAmount, 0);
  const baseCgst = BASE_ITEMS.reduce((s, x) => s + x.cgstAmount, 0);
  const baseSgst = BASE_ITEMS.reduce((s, x) => s + x.sgstAmount, 0);
  const basePreRound = baseTaxable + baseTax + 500;
  const baseGrand = Math.round(basePreRound);
  const baseRoundOff = Number((baseGrand - basePreRound).toFixed(2));

  const multiItems = Array.from({ length: 16 }, (_, idx) => {
    const src = BASE_ITEMS[idx % BASE_ITEMS.length];
    return {
      ...src,
      itemName: `${src.itemName} #${idx + 1}`,
      qty: 1,
      rate: 5000 + idx * 250,
      discountAmount: 0,
      taxableAmount: 5000 + idx * 250,
      cgstRate: 9,
      sgstRate: 9,
      cgstAmount: (5000 + idx * 250) * 0.09,
      sgstAmount: (5000 + idx * 250) * 0.09,
      igstAmount: 0,
      taxAmount: (5000 + idx * 250) * 0.18,
      lineTotal: (5000 + idx * 250) * 1.18,
    };
  });
  const multiTaxable = multiItems.reduce((s, x) => s + x.taxableAmount, 0);
  const multiTax = multiItems.reduce((s, x) => s + x.taxAmount, 0);
  const multiGrand = Math.round(multiTaxable + multiTax);

  return {
    intra: {
      voucherType: 'sales',
      voucherNo: 'INV-26-0099',
      date: now.toISOString(),
      dueDate: due.toISOString(),
      partyName: 'Zenith Tech Solutions LLP',
      partyGstin: '19AAACZ4411B1Z2',
      partyPhone: '+91 98111 22334',
      partyAddress: 'Salt Lake Sector V, Kolkata - 700091',
      shippingAddress: 'Warehouse 4, Dankuni, Hooghly - 712311',
      placeOfSupplyCode: '19',
      placeOfSupplyName: 'West Bengal',
      poNumber: 'PO-2026-441',
      ewayBillNo: 'EWB-1829401122',
      vehicleNo: 'WB-02-AB-9921',
      isInterState: false,
      items: BASE_ITEMS,
      taxableTotal: baseTaxable,
      cgstTotal: baseCgst,
      sgstTotal: baseSgst,
      igstTotal: 0,
      additionalCharges: 500,
      additionalChargesLabel: 'Delivery Charges',
      roundOff: baseRoundOff,
      grandTotal: baseGrand,
      paidAmount: 0,
      balanceAmount: baseGrand,
    },
    inter: {
      voucherType: 'sales',
      voucherNo: 'INV-26-0102',
      date: now.toISOString(),
      dueDate: due.toISOString(),
      partyName: 'Apex Retail Systems Pvt Ltd',
      partyGstin: '27AAACA8821D1Z9',
      partyPhone: '+91 98200 11223',
      partyAddress: 'Tower B, Cyber City, Lower Parel, Mumbai - 400013',
      shippingAddress: 'Warehouse 4, Bhiwandi, Thane - 421302',
      placeOfSupplyCode: '27',
      placeOfSupplyName: 'Maharashtra',
      poNumber: 'PO-MH-718',
      ewayBillNo: 'EWB-8810293310',
      vehicleNo: 'MH-02-XY-4410',
      isInterState: true,
      items: BASE_ITEMS.map((it) => ({
        ...it,
        cgstRate: 0,
        sgstRate: 0,
        igstRate: it.gstRate,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: it.taxAmount,
      })),
      taxableTotal: baseTaxable,
      cgstTotal: 0,
      sgstTotal: 0,
      igstTotal: baseTax,
      additionalCharges: 500,
      additionalChargesLabel: 'Delivery Charges',
      roundOff: baseRoundOff,
      grandTotal: baseGrand,
      paidAmount: 0,
      balanceAmount: baseGrand,
    },
    multipage: {
      voucherType: 'sales',
      voucherNo: 'INV-26-0105',
      date: now.toISOString(),
      dueDate: due.toISOString(),
      partyName: 'Eastern Infra & Electronics Ltd',
      partyGstin: '19AABCE7712M1Z4',
      partyPhone: '+91 98301 55442',
      partyAddress: 'Park Street, Kolkata - 700016',
      shippingAddress: 'New Town Action Area II, Kolkata - 700161',
      placeOfSupplyCode: '19',
      placeOfSupplyName: 'West Bengal',
      poNumber: 'PO-INF-908',
      ewayBillNo: 'EWB-5520193811',
      vehicleNo: 'WB-06-TR-1102',
      isInterState: false,
      items: multiItems,
      taxableTotal: multiTaxable,
      cgstTotal: multiTax / 2,
      sgstTotal: multiTax / 2,
      igstTotal: 0,
      additionalCharges: 0,
      roundOff: Number((multiGrand - (multiTaxable + multiTax)).toFixed(2)),
      grandTotal: multiGrand,
      paidAmount: 0,
      balanceAmount: multiGrand,
    },
    purchase: {
      voucherType: 'purchase',
      voucherNo: 'PUR-26-0048',
      date: now.toISOString(),
      dueDate: due.toISOString(),
      partyName: 'Ingram Micro Distribution India',
      partyGstin: '27AAACI4111K1ZP',
      partyPhone: '+91 22 4000 8800',
      partyAddress: 'Andheri East, Mumbai - 400069',
      placeOfSupplyCode: '27',
      placeOfSupplyName: 'Maharashtra',
      poNumber: 'PO-IN-112',
      isInterState: true,
      items: BASE_ITEMS.map((it) => ({
        ...it,
        cgstRate: 0,
        sgstRate: 0,
        igstRate: it.gstRate,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: it.taxAmount,
      })),
      taxableTotal: baseTaxable,
      cgstTotal: 0,
      sgstTotal: 0,
      igstTotal: baseTax,
      additionalCharges: 500,
      additionalChargesLabel: 'Freight Charges',
      roundOff: baseRoundOff,
      grandTotal: baseGrand,
      paidAmount: 50000,
      balanceAmount: Math.max(0, baseGrand - 50000),
    },
  };
}

const PRESET_STYLE_LABELS = {
  tally_boxed: 'Tally Classic Boxed',
  modern_minimal: 'Modern Minimal (Clean)',
  corporate_accent: 'Corporate Accent',
  compact_gst: 'Compact GST Grid',
  executive_dark: 'Executive Dark Header',
  elegant_serif: 'Classic Boutique Serif',
  retail_stripe: 'Retail Left Stripe',
};

const COLOR_PALETTES = [
  { name: 'Classic Navy', primary: '#1e3a8a', accent: '#2563eb', tableHeaderBg: '#eff6ff', tableHeaderText: '#1e293b', borderColor: '#cbd5e1' },
  { name: 'Emerald Ledger', primary: '#065f46', accent: '#10b981', tableHeaderBg: '#ecfdf5', tableHeaderText: '#064e3b', borderColor: '#a7f3d0' },
  { name: 'Charcoal Mono', primary: '#0f172a', accent: '#475569', tableHeaderBg: '#f1f5f9', tableHeaderText: '#0f172a', borderColor: '#cbd5e1' },
  { name: 'Royal Indigo', primary: '#3730a3', accent: '#6366f1', tableHeaderBg: '#eef2ff', tableHeaderText: '#312e81', borderColor: '#c7d2fe' },
  { name: 'Crimson Slate', primary: '#991b1b', accent: '#dc2626', tableHeaderBg: '#fef2f2', tableHeaderText: '#7f1d1d', borderColor: '#fecaca' },
  { name: 'Terracotta', primary: '#9a3412', accent: '#ea580c', tableHeaderBg: '#fff7ed', tableHeaderText: '#7c2d12', borderColor: '#fed7aa' },
];

const COPY_OPTION_CHIPS = [
  'ORIGINAL FOR RECIPIENT',
  'DUPLICATE FOR TRANSPORTER',
  'TRIPLICATE FOR SUPPLIER',
  'OFFICE COPY',
];

export default function InvoiceStudioPage() {
  const { can } = useAuth();
  const { pushToast } = useToast();
  const previewContainerRef = useRef(null);

  const [templates, setTemplates] = useState([]);
  const [business, setBusiness] = useState(null);
  const [selected, setSelected] = useState(null);
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [studioTab, setStudioTab] = useState('layout');
  const [zoom, setZoom] = useState(0.75);
  const [saving, setSaving] = useState(false);

  const [sampleKey, setSampleKey] = useState('intra');
  const [realVouchers, setRealVouchers] = useState([]);
  const [selectedRealId, setSelectedRealId] = useState('');
  const [previewCopies, setPreviewCopies] = useState(1);

  const canEdit = can('invoiceDesign', 'edit');
  const samples = useMemo(() => buildSampleVouchers(), []);

  const isDirty = useMemo(
    () => Boolean(selected && savedSnapshot && JSON.stringify(selected) !== savedSnapshot),
    [selected, savedSnapshot]
  );

  const selectTemplate = useCallback((tpl) => {
    setSelected(tpl);
    setSavedSnapshot(tpl ? JSON.stringify(tpl) : '');
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [tRes, bRes] = await Promise.all([api.get('/api/invoice-templates'), api.get('/api/settings/business')]);
      const list = tRes.templates || [];
      setTemplates(list);
      setBusiness(bRes.businessSettings);
      if (list.length > 0) {
        setSelected((prev) => {
          const next = list.find((x) => x._id === prev?._id) || list[0];
          setSavedSnapshot(JSON.stringify(next));
          return next;
        });
      }
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [pushToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const typesToFetch = [
      ['sales', can('sales', 'view')],
      ['estimate', can('estimates', 'view')],
      ['purchase', can('purchases', 'view')],
    ]
      .filter(([, ok]) => ok)
      .map(([t]) => t);
    if (typesToFetch.length === 0) return;

    Promise.allSettled(typesToFetch.map((t) => api.get(`/api/vouchers?type=${t}`))).then((results) => {
      const combined = [];
      for (const r of results) {
        if (r.status === 'fulfilled' && Array.isArray(r.value?.vouchers)) {
          combined.push(...r.value.vouchers.slice(0, 8));
        }
      }
      combined.sort((a, b) => new Date(b.date) - new Date(a.date));
      setRealVouchers(combined.slice(0, 20));
    });
  }, [can]);

  const handleSwitchTemplate = (nextTpl) => {
    if (!nextTpl || nextTpl._id === selected?._id) return;
    if (isDirty && !window.confirm('Discard unsaved template changes and switch templates?')) return;
    selectTemplate(nextTpl);
  };

  const updateField = (section, key, value) => {
    setSelected((prev) => ({
      ...prev,
      [section]: { ...(prev[section] || {}), [key]: value },
    }));
  };

  const handleSave = useCallback(async () => {
    if (!selected || !canEdit) return;
    setSaving(true);
    try {
      const res = await api.put(`/api/invoice-templates/${selected._id}`, selected);
      selectTemplate(res.template);
      setTemplates((prev) => prev.map((t) => (t._id === res.template._id ? res.template : t)));
      pushToast('Invoice template saved');
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }, [selected, canEdit, selectTemplate, pushToast]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (canEdit && !saving) handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canEdit, saving, handleSave]);

  const handleRevert = () => {
    if (!savedSnapshot) return;
    setSelected(JSON.parse(savedSnapshot));
    pushToast('Reverted unsaved changes');
  };

  const handleDuplicateNew = async () => {
    if (!selected) return;
    try {
      const { _id, createdAt, updatedAt, __v, ...rest } = selected;
      const res = await api.post('/api/invoice-templates', {
        ...rest,
        name: `${selected.name} (Copy)`,
        isDefaultFor: [],
      });
      selectTemplate(res.template);
      pushToast('New template created');
      loadAll();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!selected || templates.length <= 1) return;
    if (!window.confirm(`Delete template "${selected.name}"?`)) return;
    try {
      await api.delete(`/api/invoice-templates/${selected._id}`);
      pushToast('Template deleted');
      setSelected(null);
      setSavedSnapshot('');
      loadAll();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleRestorePresets = async () => {
    try {
      const res = await api.post('/api/invoice-templates/restore-presets', {});
      pushToast(
        res.addedCount > 0
          ? `Added ${res.addedCount} starter template design(s)`
          : 'All starter template designs are already loaded'
      );
      loadAll();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const moveColumn = (idx, dir) => {
    const sorted = [...(selected.columns || [])].sort((a, b) => a.order - b.order);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const temp = sorted[idx];
    sorted[idx] = sorted[swapIdx];
    sorted[swapIdx] = temp;
    const reordered = sorted.map((c, i) => ({ ...c, order: i + 1 }));
    setSelected((p) => ({ ...p, columns: reordered }));
  };

  const applyColumnPreset = (mode) => {
    const hideInService = new Set(['hsn', 'unit', 'discount']);
    const next = [...(selected.columns || [])].map((c) => {
      if (mode === 'all') return { ...c, visible: true };
      if (mode === 'service') return { ...c, visible: !hideInService.has(c.key) };
      // standard
      return { ...c, visible: true };
    });
    setSelected((p) => ({ ...p, columns: next }));
  };

  const fitPreviewToWidth = () => {
    const box = previewContainerRef.current;
    if (!box || !selected) return;
    const targetPx = selected.paperSize === 'THERMAL_80' ? 320 : selected.paperSize === 'A5' ? 560 : 794;
    const available = Math.max(300, box.clientWidth - 48);
    const computed = Math.min(1.05, Math.max(0.45, Math.round((available / targetPx) * 20) / 20));
    setZoom(computed);
  };

  if (!selected) return <PageLoader layout="studio" label="Loading Invoice Studio..." />;

  const sortedColumns = [...(selected.columns || [])].sort((a, b) => a.order - b.order);
  const extraFields = selected.extraFields || [];
  const copyLabels = selected.copyLabels?.length ? selected.copyLabels : ['ORIGINAL FOR RECIPIENT'];

  const activeVoucher =
    sampleKey === 'real' && selectedRealId
      ? realVouchers.find((v) => v._id === selectedRealId) || samples.intra
      : samples[sampleKey] || samples.intra;

  const renderedCopies =
    previewCopies === 2
      ? [copyLabels[0] || 'ORIGINAL FOR RECIPIENT', copyLabels[1] || 'DUPLICATE FOR TRANSPORTER']
      : [copyLabels[0] || 'ORIGINAL FOR RECIPIENT'];

  return (
    <div className="flex flex-col gap-3 lg:h-[calc(100dvh-7.25rem)]">
      {/* Studio Top Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border shrink-0 no-print"
        style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-base)' }}
      >
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold leading-tight">Invoice Studio</h1>
              {isDirty && (
                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  Unsaved
                </span>
              )}
            </div>
            <p className="text-[11px] truncate" style={{ color: 'var(--color-text-muted)' }}>
              2-Part Split Editor — Left: Options &amp; Columns • Right: Live {selected.paperSize} Preview
            </p>
          </div>

          <select
            aria-label="Select invoice template"
            value={selected._id}
            onChange={(e) => handleSwitchTemplate(templates.find((t) => t._id === e.target.value))}
            className="px-2.5 py-1.5 text-xs font-semibold border rounded-md"
            style={{ backgroundColor: 'var(--color-surface-bg)', borderColor: 'var(--color-border)' }}
          >
            {templates.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name} ({PRESET_STYLE_LABELS[t.presetStyle] || t.presetStyle})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {can('invoiceDesign', 'create') && (
            <>
              <button
                type="button"
                onClick={handleRestorePresets}
                title="Restore missing built-in template designs"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border rounded-md cursor-pointer hover:bg-slate-500/10"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Presets</span>
              </button>
              <button
                type="button"
                onClick={handleDuplicateNew}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border rounded-md cursor-pointer hover:bg-slate-500/10"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clone</span>
              </button>
            </>
          )}
          {isDirty && (
            <button
              type="button"
              onClick={handleRevert}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border rounded-md cursor-pointer hover:bg-slate-500/10"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Revert</span>
            </button>
          )}
          {can('invoiceDesign', 'delete') && templates.length > 1 && (
            <button
              type="button"
              onClick={handleDelete}
              title="Delete template"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border rounded-md text-red-500 cursor-pointer hover:bg-red-500/10"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border rounded-md cursor-pointer hover:bg-slate-500/10"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Test Print</span>
          </button>
          {canEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              title="Save Template (Ctrl+S)"
              className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save'}
            </button>
          )}
        </div>
      </div>

      {/* 2-PART SPLIT STUDIO WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-3 flex-1 min-h-0">
        {/* PART 1 (LEFT): OPTIONS & CUSTOMIZER */}
        <section
          aria-label="Invoice Template Options"
          className="lg:col-span-5 lg:h-full min-h-[420px] lg:min-h-0 min-w-0 flex flex-col border overflow-hidden no-print"
          style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-base)' }}
        >
          {/* Template Quick Pills Strip */}
          <div className="flex items-center gap-1.5 px-3 py-2 border-b overflow-x-auto shrink-0" style={{ borderColor: 'var(--color-border)' }}>
            {templates.map((t) => {
              const active = t._id === selected._id;
              return (
                <button
                  key={t._id}
                  type="button"
                  onClick={() => handleSwitchTemplate(t)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded-md border shrink-0 cursor-pointer transition-all ${
                    active ? 'ring-1 font-semibold' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: active ? 'color-mix(in srgb, var(--color-primary) 10%, var(--color-card-bg))' : 'transparent',
                    borderColor: active ? (t.colors?.primary || 'var(--color-primary)') : 'var(--color-border)',
                    '--tw-ring-color': t.colors?.primary || 'var(--color-primary)',
                  }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border"
                    style={{ backgroundColor: t.colors?.primary || '#1e3a8a', borderColor: 'rgba(0,0,0,0.18)' }}
                  />
                  <span>{t.name}</span>
                </button>
              );
            })}
          </div>

          {/* Options Navigation Tabs */}
          <div className="flex flex-wrap gap-1 px-3 py-2 border-b shrink-0" style={{ borderColor: 'var(--color-border)' }}>
            {[
              ['layout', 'Layout & Style'],
              ['header', 'Header & Party'],
              ['columns', 'Columns'],
              ['footer', 'Footer & QR'],
              ['extra', `Custom (${extraFields.length})`],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStudioTab(id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  studioTab === id ? 'text-white' : 'hover:bg-slate-500/10'
                }`}
                style={studioTab === id ? { backgroundColor: 'var(--color-primary)' } : undefined}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Options Body (Independent Scroll) */}
          <div className="flex-1 overflow-y-auto studio-pane-scroll p-4 space-y-4 text-xs">
            {studioTab === 'layout' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">Template Name</label>
                    <input
                      value={selected.name}
                      onChange={(e) => setSelected((p) => ({ ...p, name: e.target.value }))}
                      className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                      style={{ borderColor: 'var(--color-border)' }}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Preset Style</label>
                    <select
                      value={selected.presetStyle}
                      onChange={(e) => setSelected((p) => ({ ...p, presetStyle: e.target.value }))}
                      className="w-full px-2 py-1.5 border rounded"
                      style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                    >
                      {Object.entries(PRESET_STYLE_LABELS).map(([val, lbl]) => (
                        <option key={val} value={val}>{lbl}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Paper Size</label>
                    <select
                      value={selected.paperSize}
                      onChange={(e) => setSelected((p) => ({ ...p, paperSize: e.target.value }))}
                      className="w-full px-2 py-1.5 border rounded"
                      style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                    >
                      <option value="A4">A4 (210 × 297 mm)</option>
                      <option value="A5">A5 (148 × 210 mm)</option>
                      <option value="THERMAL_80">80mm Thermal POS</option>
                    </select>
                  </div>
                </div>

                {/* Items Per Page (Tally-style Multi-Page Pagination) */}
                {selected.paperSize !== 'THERMAL_80' && (
                  <div className="p-2.5 border rounded-lg space-y-2" style={{ borderColor: 'var(--color-border)' }}>
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-semibold">Items Per Page (Multi-Page Split)</label>
                      <input
                        type="number"
                        min="0"
                        max="60"
                        value={selected.itemsPerPage ?? 0}
                        onChange={(e) => setSelected((p) => ({ ...p, itemsPerPage: Math.max(0, Math.min(60, Number(e.target.value) || 0)) }))}
                        className="w-16 px-2 py-1 border rounded bg-transparent text-center font-semibold"
                        style={{ borderColor: 'var(--color-border)' }}
                        title="0 = Auto flow"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        [0, 'Auto'],
                        [10, '10 / pg'],
                        [12, '12 / pg'],
                        [15, '15 / pg'],
                        [18, '18 / pg'],
                        [20, '20 / pg'],
                      ].map(([val, lbl]) => {
                        const active = (selected.itemsPerPage ?? 0) === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setSelected((p) => ({ ...p, itemsPerPage: val }))}
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                              active ? 'text-white' : 'hover:bg-slate-500/10'
                            }`}
                            style={
                              active
                                ? { backgroundColor: 'var(--color-primary)', borderColor: 'var(--color-primary)' }
                                : { borderColor: 'var(--color-border)' }
                            }
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] opacity-65">
                      0 = Browser auto-flow. Set 10–15 to split long bills cleanly across A4 sheets with Page 1 of N headers &amp; subtotals.
                    </p>
                  </div>
                )}

                {/* Quick Color Palettes + Custom Pickers */}
                <div className="p-3 border rounded-lg space-y-2.5" style={{ borderColor: 'var(--color-border)' }}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5" /> Color Theme
                    </span>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selected.colors?.zebraStriping || false}
                        onChange={(e) => updateField('colors', 'zebraStriping', e.target.checked)}
                      />
                      <span>Zebra Rows</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_PALETTES.map(({ name: palName, ...palColors }) => (
                      <button
                        key={palName}
                        type="button"
                        onClick={() =>
                          setSelected((p) => ({
                            ...p,
                            colors: { ...(p.colors || {}), ...palColors },
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] cursor-pointer hover:bg-slate-500/10"
                        style={{ borderColor: 'var(--color-border)' }}
                      >
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: palColors.primary }} />
                        <span>{palName}</span>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-5 gap-2 pt-1">
                    {[
                      ['primary', 'Primary'],
                      ['accent', 'Accent'],
                      ['tableHeaderBg', 'Header Bg'],
                      ['tableHeaderText', 'Header Text'],
                      ['borderColor', 'Border'],
                    ].map(([k, lbl]) => (
                      <div key={k}>
                        <label className="block text-[10px] font-semibold mb-1 truncate">{lbl}</label>
                        <input
                          type="color"
                          value={selected.colors?.[k] || '#1e3a8a'}
                          onChange={(e) => updateField('colors', k, e.target.value)}
                          className="w-full h-7 rounded cursor-pointer border"
                          style={{ borderColor: 'var(--color-border)' }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Typography & Page Margins */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold mb-1">Font Family</label>
                    <select
                      value={selected.typography?.fontFamily || 'Inter'}
                      onChange={(e) => updateField('typography', 'fontFamily', e.target.value)}
                      className="w-full px-2 py-1.5 border rounded"
                      style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                    >
                      <option value="Inter">Inter</option>
                      <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                      <option value="Roboto">Roboto</option>
                      <option value="Georgia">Classic Serif (Georgia)</option>
                      <option value="Courier New">Monospace (Tally Dot)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Font Size (pt)</label>
                    <input
                      type="number"
                      min="7"
                      max="15"
                      value={selected.typography?.fontSizePt || 10}
                      onChange={(e) => updateField('typography', 'fontSizePt', Number(e.target.value))}
                      className="w-full px-2 py-1.5 border rounded bg-transparent"
                      style={{ borderColor: 'var(--color-border)' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Page Margins (mm) — helpful for pre-printed letterheads</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      ['top', 'Top'],
                      ['right', 'Right'],
                      ['bottom', 'Bottom'],
                      ['left', 'Left'],
                    ].map(([side, lbl]) => (
                      <div key={side}>
                        <span className="block text-[10px] opacity-70 mb-0.5">{lbl}</span>
                        <input
                          type="number"
                          min="2"
                          max="30"
                          value={selected.marginsMm?.[side] ?? 10}
                          onChange={(e) => updateField('marginsMm', side, Number(e.target.value))}
                          className="w-full px-2 py-1 border rounded bg-transparent"
                          style={{ borderColor: 'var(--color-border)' }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Watermark & Header Banner */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold mb-1">Watermark Text</label>
                    <input
                      placeholder="e.g. PAID / CONFIDENTIAL"
                      value={selected.branding?.watermarkText || ''}
                      onChange={(e) => updateField('branding', 'watermarkText', e.target.value)}
                      className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                      style={{ borderColor: 'var(--color-border)' }}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      Watermark Opacity ({Math.round((selected.branding?.watermarkOpacity ?? 0.08) * 100)}%)
                    </label>
                    <input
                      type="range"
                      min="0.02"
                      max="0.35"
                      step="0.01"
                      value={selected.branding?.watermarkOpacity ?? 0.08}
                      onChange={(e) => updateField('branding', 'watermarkOpacity', Number(e.target.value))}
                      className="w-full mt-2"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-semibold mb-1">Header Banner Style (Boxed / Accent / Stripe)</label>
                    <select
                      value={selected.branding?.headerBgStyle || 'bordered'}
                      onChange={(e) => updateField('branding', 'headerBgStyle', e.target.value)}
                      className="w-full px-2 py-1.5 border rounded"
                      style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                    >
                      <option value="bordered">Clean Bordered</option>
                      <option value="tint">Tinted Fill</option>
                      <option value="solid">Solid Primary Fill</option>
                    </select>
                  </div>
                </div>

                {/* Copy Label & Default Voucher Mapping */}
                <div className="space-y-2">
                  <label className="block font-semibold">Primary Copy Badge Label</label>
                  <div className="flex flex-wrap gap-1.5">
                    {COPY_OPTION_CHIPS.map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setSelected((p) => ({ ...p, copyLabels: [lbl, 'DUPLICATE FOR TRANSPORTER'] }))}
                        className={`px-2 py-1 rounded border text-[10px] font-semibold cursor-pointer ${
                          copyLabels[0] === lbl ? 'text-white' : 'hover:bg-slate-500/10'
                        }`}
                        style={
                          copyLabels[0] === lbl
                            ? { backgroundColor: 'var(--color-primary)', borderColor: 'var(--color-primary)' }
                            : { borderColor: 'var(--color-border)' }
                        }
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Default Template For</label>
                  <div className="flex flex-wrap gap-3">
                    {['sales', 'estimate', 'credit_note', 'purchase', 'debit_note'].map((vt) => (
                      <label key={vt} className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={(selected.isDefaultFor || []).includes(vt)}
                          onChange={(e) => {
                            const curr = new Set(selected.isDefaultFor || []);
                            if (e.target.checked) curr.add(vt);
                            else curr.delete(vt);
                            setSelected((p) => ({ ...p, isDefaultFor: Array.from(curr) }));
                          }}
                        />
                        <span className="uppercase">{vt.replace('_', ' ')}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {studioTab === 'header' && (
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold mb-1">Document Title</label>
                  <input
                    value={selected.headerFields?.documentTitle || ''}
                    onChange={(e) => updateField('headerFields', 'documentTitle', e.target.value)}
                    className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                    style={{ borderColor: 'var(--color-border)' }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Logo Position</label>
                    <select
                      value={selected.branding?.logoPosition || 'left'}
                      onChange={(e) => updateField('branding', 'logoPosition', e.target.value)}
                      className="w-full px-2 py-1.5 border rounded"
                      style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Logo Size ({selected.branding?.logoSizePx || 64}px)</label>
                    <input
                      type="range"
                      min="28"
                      max="130"
                      value={selected.branding?.logoSizePx || 64}
                      onChange={(e) => updateField('branding', 'logoSizePx', Number(e.target.value))}
                      className="w-full mt-2"
                    />
                  </div>
                </div>

                <p className="font-semibold pt-1 border-t" style={{ borderColor: 'var(--color-border)' }}>Company &amp; Voucher Fields</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['branding', 'showLogo', 'Show Logo'],
                    ['headerFields', 'showTradeName', 'Trade Name'],
                    ['headerFields', 'showGstin', 'Company GSTIN'],
                    ['headerFields', 'showPan', 'Company PAN'],
                    ['headerFields', 'showAddress', 'Company Address'],
                    ['headerFields', 'showPhone', 'Phone'],
                    ['headerFields', 'showEmail', 'Email'],
                    ['headerFields', 'showWebsite', 'Website'],
                    ['headerFields', 'showDueDate', 'Due Date'],
                    ['headerFields', 'showPoNumber', 'PO / Ref No'],
                    ['headerFields', 'showEwayBill', 'E-Way Bill'],
                    ['headerFields', 'showVehicleNo', 'Transport / Vehicle'],
                    ['headerFields', 'showPlaceOfSupply', 'Place of Supply'],
                  ].map(([sec, key, lbl]) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={Boolean(selected[sec]?.[key])} onChange={(e) => updateField(sec, key, e.target.checked)} />
                      <span>{lbl}</span>
                    </label>
                  ))}
                </div>

                <p className="font-semibold pt-2 border-t" style={{ borderColor: 'var(--color-border)' }}>Party / Billing Fields</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['partyFields', 'showBillTo', 'Bill To Block'],
                    ['partyFields', 'showShipTo', 'Ship To Block'],
                    ['partyFields', 'showPartyGstin', 'Party GSTIN'],
                    ['partyFields', 'showPartyPhone', 'Party Phone'],
                  ].map(([sec, key, lbl]) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={Boolean(selected[sec]?.[key])} onChange={(e) => updateField(sec, key, e.target.checked)} />
                      <span>{lbl}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {studioTab === 'columns' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="opacity-75">Toggle, rename, align, size &amp; reorder columns:</p>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => applyColumnPreset('all')} className="px-2 py-0.5 text-[10px] border rounded cursor-pointer hover:bg-slate-500/10" style={{ borderColor: 'var(--color-border)' }}>Show All</button>
                    <button type="button" onClick={() => applyColumnPreset('service')} className="px-2 py-0.5 text-[10px] border rounded cursor-pointer hover:bg-slate-500/10" style={{ borderColor: 'var(--color-border)' }}>Service Mode</button>
                  </div>
                </div>
                {sortedColumns.map((col, idx) => (
                  <div key={col.key} className="flex flex-wrap items-center gap-1.5 p-2 border rounded-md" style={{ borderColor: 'var(--color-border)' }}>
                    <input
                      type="checkbox"
                      checked={col.visible}
                      onChange={(e) => {
                        const next = sortedColumns.map((c) => (c.key === col.key ? { ...c, visible: e.target.checked } : c));
                        setSelected((p) => ({ ...p, columns: next }));
                      }}
                    />
                    <input
                      value={col.label}
                      onChange={(e) => {
                        const next = sortedColumns.map((c) => (c.key === col.key ? { ...c, label: e.target.value } : c));
                        setSelected((p) => ({ ...p, columns: next }));
                      }}
                      className="flex-1 min-w-[90px] px-2 py-1 border rounded bg-transparent"
                      style={{ borderColor: 'var(--color-border)' }}
                    />
                    <input
                      title="Column width (e.g. auto, 56px, 12%)"
                      placeholder="auto"
                      value={col.width || 'auto'}
                      onChange={(e) => {
                        const next = sortedColumns.map((c) => (c.key === col.key ? { ...c, width: e.target.value } : c));
                        setSelected((p) => ({ ...p, columns: next }));
                      }}
                      className="w-16 px-1.5 py-1 border rounded bg-transparent font-mono text-[10px] text-center"
                      style={{ borderColor: 'var(--color-border)' }}
                    />
                    <div className="inline-flex border rounded overflow-hidden" style={{ borderColor: 'var(--color-border)' }}>
                      {[
                        ['left', AlignLeft],
                        ['center', AlignCenter],
                        ['right', AlignRight],
                      ].map(([al, Icon]) => (
                        <button
                          key={al}
                          type="button"
                          title={`Align ${al}`}
                          onClick={() => {
                            const next = sortedColumns.map((c) => (c.key === col.key ? { ...c, align: al } : c));
                            setSelected((p) => ({ ...p, columns: next }));
                          }}
                          className={`p-1 cursor-pointer ${col.align === al ? 'text-white' : 'hover:bg-slate-500/10'}`}
                          style={col.align === al ? { backgroundColor: 'var(--color-primary)' } : undefined}
                        >
                          <Icon className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={() => moveColumn(idx, -1)} className="p-1 hover:bg-slate-500/15 rounded cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => moveColumn(idx, 1)} className="p-1 hover:bg-slate-500/15 rounded cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            )}

            {studioTab === 'footer' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['showHsnSummary', 'HSN/SAC Tax Summary'],
                    ['showAmountInWords', 'Amount in Words'],
                    ['showRoundOff', 'Round Off'],
                    ['showReceivedBalance', 'Received & Balance'],
                    ['showBankDetails', 'Bank Details'],
                    ['showUpiQr', 'Dynamic UPI QR Code'],
                    ['showTerms', 'Terms & Conditions'],
                    ['showDeclaration', 'GST Declaration'],
                    ['showSignature', 'Digital Signature'],
                    ['showStamp', 'Company Stamp'],
                  ].map(([key, lbl]) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={Boolean(selected.footerFields?.[key])} onChange={(e) => updateField('footerFields', key, e.target.checked)} />
                      <span>{lbl}</span>
                    </label>
                  ))}
                </div>
                <p className="text-[10px] opacity-65">
                  Note: Received &amp; Balance displays on Purchase Bills only when a payment is recorded (hidden on Sales &amp; Estimates).
                </p>

                {/* Signature & Stamp Position & Size Controls */}
                <div className="p-3 border rounded-lg space-y-3" style={{ borderColor: 'var(--color-border)' }}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Signature &amp; Stamp Layout</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelected((p) => ({
                          ...p,
                          footerFields: {
                            ...(p.footerFields || {}),
                            signatureSizePx: 44,
                            stampSizePx: 48,
                            signatoryPosition: 'right',
                            stampLayout: 'stamp_left',
                            signatureOffsetX: 0,
                            signatureOffsetY: 0,
                            stampOffsetX: 0,
                            stampOffsetY: 0,
                          },
                        }))
                      }
                      className="text-[10px] px-2 py-0.5 border rounded hover:bg-slate-500/10 cursor-pointer"
                      style={{ borderColor: 'var(--color-border)' }}
                    >
                      Reset Position/Size
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10.5px] font-semibold mb-1">Signatory Alignment</label>
                      <div className="grid grid-cols-3 border rounded overflow-hidden" style={{ borderColor: 'var(--color-border)' }}>
                        {[
                          ['left', 'Left'],
                          ['center', 'Center'],
                          ['right', 'Right'],
                        ].map(([pos, lbl]) => {
                          const active = (selected.footerFields?.signatoryPosition || 'right') === pos;
                          return (
                            <button
                              key={pos}
                              type="button"
                              onClick={() => updateField('footerFields', 'signatoryPosition', pos)}
                              className={`py-1 text-[10.5px] font-semibold cursor-pointer ${active ? 'text-white' : 'hover:bg-slate-500/10'}`}
                              style={active ? { backgroundColor: 'var(--color-primary)' } : undefined}
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold mb-1">Stamp / Sign Order</label>
                      <select
                        value={selected.footerFields?.stampLayout || 'stamp_left'}
                        onChange={(e) => updateField('footerFields', 'stampLayout', e.target.value)}
                        className="w-full px-2 py-1 border rounded text-[11px]"
                        style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                      >
                        <option value="stamp_left">Stamp + Signature</option>
                        <option value="sig_left">Signature + Stamp</option>
                        <option value="overlap">Overlap (Stamp behind Sign)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Signature Size + Offset */}
                    <div className="p-2 border rounded space-y-1.5" style={{ borderColor: 'var(--color-border)' }}>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[11px]">Signature Size</span>
                        <span className="font-mono text-[10.5px] font-bold">{selected.footerFields?.signatureSizePx ?? 44}px</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateField('footerFields', 'signatureSizePx', Math.max(20, (selected.footerFields?.signatureSizePx ?? 44) - 4))}
                          className="px-2 py-0.5 border rounded font-bold cursor-pointer hover:bg-slate-500/10"
                          style={{ borderColor: 'var(--color-border)' }}
                        >
                          -
                        </button>
                        <input
                          type="range"
                          min="20"
                          max="140"
                          value={selected.footerFields?.signatureSizePx ?? 44}
                          onChange={(e) => updateField('footerFields', 'signatureSizePx', Number(e.target.value))}
                          className="flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => updateField('footerFields', 'signatureSizePx', Math.min(140, (selected.footerFields?.signatureSizePx ?? 44) + 4))}
                          className="px-2 py-0.5 border rounded font-bold cursor-pointer hover:bg-slate-500/10"
                          style={{ borderColor: 'var(--color-border)' }}
                        >
                          +
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <label className="text-[10px]">
                          X ({selected.footerFields?.signatureOffsetX ?? 0}px)
                          <input
                            type="range"
                            min="-80"
                            max="80"
                            value={selected.footerFields?.signatureOffsetX ?? 0}
                            onChange={(e) => updateField('footerFields', 'signatureOffsetX', Number(e.target.value))}
                            className="w-full"
                          />
                        </label>
                        <label className="text-[10px]">
                          Y ({selected.footerFields?.signatureOffsetY ?? 0}px)
                          <input
                            type="range"
                            min="-50"
                            max="50"
                            value={selected.footerFields?.signatureOffsetY ?? 0}
                            onChange={(e) => updateField('footerFields', 'signatureOffsetY', Number(e.target.value))}
                            className="w-full"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Stamp Size + Offset */}
                    <div className="p-2 border rounded space-y-1.5" style={{ borderColor: 'var(--color-border)' }}>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[11px]">Stamp Size</span>
                        <span className="font-mono text-[10.5px] font-bold">{selected.footerFields?.stampSizePx ?? 48}px</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateField('footerFields', 'stampSizePx', Math.max(20, (selected.footerFields?.stampSizePx ?? 48) - 4))}
                          className="px-2 py-0.5 border rounded font-bold cursor-pointer hover:bg-slate-500/10"
                          style={{ borderColor: 'var(--color-border)' }}
                        >
                          -
                        </button>
                        <input
                          type="range"
                          min="20"
                          max="140"
                          value={selected.footerFields?.stampSizePx ?? 48}
                          onChange={(e) => updateField('footerFields', 'stampSizePx', Number(e.target.value))}
                          className="flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => updateField('footerFields', 'stampSizePx', Math.min(140, (selected.footerFields?.stampSizePx ?? 48) + 4))}
                          className="px-2 py-0.5 border rounded font-bold cursor-pointer hover:bg-slate-500/10"
                          style={{ borderColor: 'var(--color-border)' }}
                        >
                          +
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <label className="text-[10px]">
                          X ({selected.footerFields?.stampOffsetX ?? 0}px)
                          <input
                            type="range"
                            min="-80"
                            max="80"
                            value={selected.footerFields?.stampOffsetX ?? 0}
                            onChange={(e) => updateField('footerFields', 'stampOffsetX', Number(e.target.value))}
                            className="w-full"
                          />
                        </label>
                        <label className="text-[10px]">
                          Y ({selected.footerFields?.stampOffsetY ?? 0}px)
                          <input
                            type="range"
                            min="-50"
                            max="50"
                            value={selected.footerFields?.stampOffsetY ?? 0}
                            onChange={(e) => updateField('footerFields', 'stampOffsetY', Number(e.target.value))}
                            className="w-full"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Custom Terms (overrides business default)</label>
                  <textarea
                    rows={3}
                    value={selected.footerFields?.customTerms || ''}
                    onChange={(e) => updateField('footerFields', 'customTerms', e.target.value)}
                    className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                    style={{ borderColor: 'var(--color-border)' }}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">GST Declaration Text</label>
                  <textarea
                    rows={2}
                    value={selected.footerFields?.declarationText || ''}
                    onChange={(e) => updateField('footerFields', 'declarationText', e.target.value)}
                    className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                    style={{ borderColor: 'var(--color-border)' }}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Signatory Label</label>
                  <input
                    value={selected.footerFields?.signatoryLabel || 'Authorized Signatory'}
                    onChange={(e) => updateField('footerFields', 'signatoryLabel', e.target.value)}
                    className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                    style={{ borderColor: 'var(--color-border)' }}
                  />
                </div>
              </div>
            )}

            {studioTab === 'extra' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="opacity-75">Add static custom key/value lines (e.g. MSME Udyam, DL No, Salesman):</p>
                  <button
                    type="button"
                    onClick={() =>
                      setSelected((p) => ({
                        ...p,
                        extraFields: [...(p.extraFields || []), { label: 'MSME Udyam', value: '', position: 'header' }],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 border rounded-md font-semibold cursor-pointer hover:bg-slate-500/10"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Field
                  </button>
                </div>

                {extraFields.length === 0 ? (
                  <div className="p-4 border border-dashed rounded-md text-center opacity-60" style={{ borderColor: 'var(--color-border)' }}>
                    No custom fields added yet.
                  </div>
                ) : (
                  extraFields.map((ef, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-1.5 p-2 border rounded-md items-center" style={{ borderColor: 'var(--color-border)' }}>
                      <input
                        placeholder="Label"
                        value={ef.label}
                        onChange={(e) => {
                          const next = extraFields.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x));
                          setSelected((p) => ({ ...p, extraFields: next }));
                        }}
                        className="col-span-4 px-2 py-1 border rounded bg-transparent"
                        style={{ borderColor: 'var(--color-border)' }}
                      />
                      <input
                        placeholder="Value"
                        value={ef.value}
                        onChange={(e) => {
                          const next = extraFields.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x));
                          setSelected((p) => ({ ...p, extraFields: next }));
                        }}
                        className="col-span-4 px-2 py-1 border rounded bg-transparent"
                        style={{ borderColor: 'var(--color-border)' }}
                      />
                      <select
                        value={ef.position || 'header'}
                        onChange={(e) => {
                          const next = extraFields.map((x, i) => (i === idx ? { ...x, position: e.target.value } : x));
                          setSelected((p) => ({ ...p, extraFields: next }));
                        }}
                        className="col-span-3 px-1.5 py-1 border rounded"
                        style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                      >
                        <option value="header">Header</option>
                        <option value="footer">Footer</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setSelected((p) => ({
                            ...p,
                            extraFields: extraFields.filter((_, i) => i !== idx),
                          }))
                        }
                        className="col-span-1 p-1 text-red-500 cursor-pointer flex justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </section>

        {/* PART 2 (RIGHT): LIVE INVOICE PREVIEW */}
        <section
          aria-label="Live Invoice Preview"
          className="lg:col-span-7 h-[72dvh] lg:h-full min-h-0 min-w-0 flex flex-col border overflow-hidden print-scroll-reset"
          style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-base)' }}
        >
          {/* Preview Toolbar */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b shrink-0 text-xs no-print"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold flex items-center gap-1 mr-1">
                <FileText className="w-3.5 h-3.5" /> Sample:
              </span>
              {[
                ['intra', 'CGST+SGST'],
                ['inter', 'IGST'],
                ['multipage', '16 Items'],
                ['purchase', 'Purchase'],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSampleKey(k)}
                  className={`px-2 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                    sampleKey === k ? 'text-white' : 'hover:bg-slate-500/10'
                  }`}
                  style={
                    sampleKey === k
                      ? { backgroundColor: 'var(--color-primary)', borderColor: 'var(--color-primary)' }
                      : { borderColor: 'var(--color-border)' }
                  }
                >
                  {lbl}
                </button>
              ))}

              {realVouchers.length > 0 && (
                <select
                  aria-label="Load real voucher for preview"
                  value={sampleKey === 'real' ? selectedRealId : ''}
                  onChange={(e) => {
                    if (!e.target.value) return setSampleKey('intra');
                    setSelectedRealId(e.target.value);
                    setSampleKey('real');
                  }}
                  className="px-2 py-1 border rounded text-[11px]"
                  style={{ backgroundColor: 'var(--color-surface-bg)', borderColor: 'var(--color-border)' }}
                >
                  <option value="">Real Voucher...</option>
                  {realVouchers.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.voucherNo} — {v.partyName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewCopies((c) => (c === 1 ? 2 : 1))}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] cursor-pointer ${
                  previewCopies === 2 ? 'font-semibold' : ''
                }`}
                style={{
                  borderColor: previewCopies === 2 ? 'var(--color-primary)' : 'var(--color-border)',
                  backgroundColor: previewCopies === 2 ? 'color-mix(in srgb, var(--color-primary) 10%, transparent)' : 'transparent',
                }}
              >
                <Copy className="w-3 h-3" /> {previewCopies === 2 ? '2 Copies' : '1 Copy'}
              </button>

              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={fitPreviewToWidth}
                  title="Fit page to preview pane"
                  className="inline-flex items-center gap-1 px-2 py-1 border rounded text-[11px] cursor-pointer hover:bg-slate-500/10"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <Maximize2 className="w-3 h-3" /> Fit
                </button>
                {[0.65, 0.75, 1].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoom(z)}
                    className={`px-1.5 py-1 border rounded text-[11px] cursor-pointer ${
                      Math.abs(zoom - z) < 0.02 ? 'font-bold' : 'opacity-75'
                    }`}
                    style={{ borderColor: Math.abs(zoom - z) < 0.02 ? 'var(--color-primary)' : 'var(--color-border)' }}
                  >
                    {Math.round(z * 100)}%
                  </button>
                ))}
                <input
                  aria-label="Preview zoom"
                  type="range"
                  min="0.45"
                  max="1.1"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-16"
                />
              </div>
            </div>
          </div>

          {/* Scrollable Preview Sheet Canvas */}
          <PreviewViewport
            containerRef={previewContainerRef}
            zoom={zoom}
            className="bg-slate-200/80 dark:bg-slate-950/70"
          >
            {renderedCopies.map((copyLbl, idx) => (
              <div key={`${copyLbl}-${idx}`} className={idx > 0 ? 'print-page-break' : ''}>
                <A4InvoiceRenderer
                  voucher={activeVoucher}
                  template={{ ...selected, copyLabels: [copyLbl] }}
                  business={business}
                />
              </div>
            ))}
          </PreviewViewport>
        </section>
      </div>
    </div>
  );
}
