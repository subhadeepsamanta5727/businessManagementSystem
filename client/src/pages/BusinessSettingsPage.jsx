import { useEffect, useState } from 'react';
import { Plus, Save, Trash2, Upload } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import { PageLoader } from '../components/Common/LoadingScreen';
import { INDIAN_STATES } from '../utils/format';
import { BUSINESS_TYPE_OPTIONS } from '../utils/period';

export default function BusinessSettingsPage({ activeSection = 'all', embedded = false }) {
  const { can } = useAuth();
  const { refreshPublicSettings } = useSettings();
  const { pushToast } = useToast();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const canEdit = can('businessSettings', 'edit');

  const handleToggleMultiWarehouse = async () => {
    if (!canEdit || !form) return;
    const nextVal = !Boolean(form.enableMultiWarehouse);
    try {
      const res = await api.patch('/api/settings/business/multi-warehouse', { enabled: nextVal });
      setForm((p) => ({ ...p, enableMultiWarehouse: res.enableMultiWarehouse }));
      await refreshPublicSettings();
      pushToast(`Multi-Warehouse ${res.enableMultiWarehouse ? 'enabled' : 'disabled'}`);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleToggleTaxCenter = async () => {
    if (!canEdit || !form) return;
    const nextVal = form.enableTaxCenter === false;
    try {
      const res = await api.patch('/api/settings/business/tax-center', { enabled: nextVal });
      setForm((p) => ({ ...p, enableTaxCenter: res.enableTaxCenter }));
      await refreshPublicSettings();
      pushToast(`Tax Overview module ${res.enableTaxCenter ? 'enabled' : 'disabled'}`);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleToggleGst = async () => {
    if (!canEdit || !form) return;
    const nextVal = form.enableGst === false;
    try {
      const res = await api.patch('/api/settings/business/gst', { enabled: nextVal });
      setForm((p) => ({ ...p, enableGst: res.enableGst }));
      await refreshPublicSettings();
      pushToast(`Indian GST Engine ${res.enableGst ? 'enabled' : 'disabled'}`);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  useEffect(() => {
    api.get('/api/settings/business').then((res) => setForm(res.businessSettings)).catch((err) => pushToast(err.message, 'error'));
  }, [pushToast]);

  const handleImageUpload = (field, file) => {
    if (!file) return;
    if (file.size > 1_200_000) return pushToast('Image must be under 1.2 MB', 'error');
    const reader = new FileReader();
    reader.onload = () => setForm((p) => ({ ...p, [field]: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        approvalThresholdAmount: Number(form.approvalThresholdAmount || 0),
        lockBeforeDate: form.lockBeforeDate ? String(form.lockBeforeDate).slice(0, 10) : null,
      };
      const res = await api.put('/api/settings/business', payload);
      setForm(res.businessSettings);
      await refreshPublicSettings();
      pushToast('Business settings saved');
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <PageLoader label="Loading business settings..." />;

  const showCompany = activeSection === 'all' || activeSection === 'company';
  const showModules = activeSection === 'all' || activeSection === 'modules';
  const showPrefixes = activeSection === 'all' || activeSection === 'prefixes';
  const showBanks = activeSection === 'all' || activeSection === 'banks';
  const showAssets = activeSection === 'all' || activeSection === 'assets';

  const sectionMeta = {
    company: { title: 'Company & GST Profile', subtitle: 'Manage company legal/trade names, GSTIN, PAN, state & address' },
    modules: { title: 'Modules, GST & Period Lock', subtitle: 'Multi-Warehouse ON/OFF, Indian GST Engine, Duplicate Invoice Copies & Period Lock' },
    prefixes: { title: 'Voucher Prefixes & FY Settings', subtitle: 'Configure financial year dates, currency symbol, voucher number prefixes & default terms' },
    banks: { title: 'Bank Accounts & UPI QR', subtitle: 'Configure default bank accounts & UPI IDs for dynamic A4 invoice & receipt QR codes' },
    assets: { title: 'Stamp, Seal & Signature', subtitle: 'Upload Company Logo, Authorized Signature & Seal for A4 printable invoices' },
  }[activeSection] || {
    title: 'Business & Accounting Settings',
    subtitle: 'Configure GSTIN, Multi-Warehouse mode, Maker-Checker security, Period Lock & Bank/UPI details',
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {embedded ? (
            <h2 className="text-base font-bold">{sectionMeta.title}</h2>
          ) : (
            <h1 className="text-xl font-bold">{sectionMeta.title}</h1>
          )}
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            {sectionMeta.subtitle}
          </p>
        </div>
        {canEdit && (
          <button
            type="submit"
            disabled={saving}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        )}
      </div>

      {/* Company Info */}
      {showCompany && (
      <div className="p-5 border space-y-4" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-base)' }}>
        <h2 className="text-sm font-bold border-b pb-2" style={{ borderColor: 'var(--color-border)' }}>Company & GST Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Company Legal Name</label>
            <input value={form.companyName || ''} onChange={(e) => setForm((p) => ({ ...p, companyName: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Trade Name</label>
            <input value={form.tradeName || ''} onChange={(e) => setForm((p) => ({ ...p, tradeName: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Business Type</label>
            <select
              value={form.businessType || 'pvt_ltd'}
              onChange={(e) => setForm((p) => ({ ...p, businessType: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded cursor-pointer"
              style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
            >
              {BUSINESS_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">GSTIN</label>
            <input value={form.gstin || ''} onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">PAN</label>
            <input value={form.pan || ''} onChange={(e) => setForm((p) => ({ ...p, pan: e.target.value.toUpperCase() }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          {['pvt_ltd', 'public_ltd', 'opc', 'llp'].includes(form.businessType || 'pvt_ltd') && (
            <div>
              <label className="block text-xs font-semibold mb-1">{form.businessType === 'llp' ? 'LLPIN' : 'CIN'}</label>
              <input value={form.cin || ''} onChange={(e) => setForm((p) => ({ ...p, cin: e.target.value.toUpperCase() }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono" style={{ borderColor: 'var(--color-border)' }} />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Home State (GST)</label>
            <select
              value={form.stateCode}
              onChange={(e) => {
                const st = INDIAN_STATES.find((s) => s.code === e.target.value);
                setForm((p) => ({ ...p, stateCode: e.target.value, stateName: st?.name || p.stateName }));
              }}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            >
              {INDIAN_STATES.map((s) => <option key={s.code} value={s.code}>{s.code} - {s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input value={form.phone || ''} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold mb-1">Registered Address</label>
            <input value={form.address || ''} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
        </div>
      </div>
      )}

      {/* Feature Toggles & Security Locks */}
      {showModules && (
      <div className="p-5 border space-y-4" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-base)' }}>
        <h2 className="text-sm font-bold border-b pb-2" style={{ borderColor: 'var(--color-border)' }}>ERP Modules, Multi-Warehouse & Security Controls</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="flex items-start justify-between gap-3 p-3 border rounded" style={{ borderColor: 'var(--color-border)' }}>
            <div>
              <p className="font-bold">Multi-Warehouse / Godowns</p>
              <p className="opacity-70">Turns Warehouse module, godown stock splits &amp; stock transfers ON or OFF.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(form.enableMultiWarehouse)}
              disabled={!canEdit}
              onClick={handleToggleMultiWarehouse}
              className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                form.enableMultiWarehouse
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-500/20 text-slate-600 dark:text-slate-300'
              } disabled:opacity-50`}
            >
              {form.enableMultiWarehouse ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="flex items-start justify-between gap-3 p-3 border rounded" style={{ borderColor: 'var(--color-border)' }}>
            <div>
              <p className="font-bold">Tax Overview Section (Sidebar)</p>
              <p className="opacity-70">Shows Tax Overview in sidebar with GST summary, Income Tax estimate &amp; PF/ESI/TDS.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.enableTaxCenter !== false}
              disabled={!canEdit}
              onClick={handleToggleTaxCenter}
              className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                form.enableTaxCenter !== false
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-500/20 text-slate-600 dark:text-slate-300'
              } disabled:opacity-50`}
            >
              {form.enableTaxCenter !== false ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="flex items-start justify-between gap-3 p-3 border rounded" style={{ borderColor: 'var(--color-border)' }}>
            <div>
              <p className="font-bold">Indian GST Engine</p>
              <p className="opacity-70">Turns CGST / SGST / IGST calculations &amp; HSN summaries ON or OFF.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.enableGst !== false}
              disabled={!canEdit}
              onClick={handleToggleGst}
              className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                form.enableGst !== false
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-500/20 text-slate-600 dark:text-slate-300'
              } disabled:opacity-50`}
            >
              {form.enableGst !== false ? 'ON' : 'OFF'}
            </button>
          </div>
          <label className="flex items-start gap-2.5 p-3 border rounded cursor-pointer" style={{ borderColor: 'var(--color-border)' }}>
            <input type="checkbox" checked={form.enableDuplicateCopy !== false} onChange={(e) => setForm((p) => ({ ...p, enableDuplicateCopy: e.target.checked }))} className="mt-0.5" />
            <div>
              <p className="font-bold">Print 2 Invoice Copies (Original + Duplicate)</p>
              <p className="opacity-70">Print Preview generates both ORIGINAL FOR RECIPIENT and DUPLICATE FOR TRANSPORTER.</p>
            </div>
          </label>
          <label className="flex items-start gap-2.5 p-3 border rounded cursor-pointer" style={{ borderColor: 'var(--color-border)' }}>
            <input type="checkbox" checked={Boolean(form.enableMakerChecker)} onChange={(e) => setForm((p) => ({ ...p, enableMakerChecker: e.target.checked }))} className="mt-0.5" />
            <div>
              <p className="font-bold">Maker-Checker Approval Workflow</p>
              <p className="opacity-70">Requires Manager/Admin approval for vouchers above threshold.</p>
            </div>
          </label>
          <div className="p-3 border rounded space-y-2" style={{ borderColor: 'var(--color-border)' }}>
            <label className="block font-bold">Financial Period Lock Date (GST Safeguard)</label>
            <input
              type="date"
              value={form.lockBeforeDate ? String(form.lockBeforeDate).slice(0, 10) : ''}
              onChange={(e) => setForm((p) => ({ ...p, lockBeforeDate: e.target.value || null }))}
              className="w-full px-2 py-1 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
        </div>
      </div>
      )}

      {/* Voucher Prefixes, FY Dates & Default Terms */}
      {showPrefixes && (
      <div className="p-5 border space-y-4" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-base)' }}>
        <h2 className="text-sm font-bold border-b pb-2" style={{ borderColor: 'var(--color-border)' }}>Financial Year & Currency</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Financial Year Start</label>
            <input
              type="date"
              value={form.financialYearStart ? String(form.financialYearStart).slice(0, 10) : ''}
              onChange={(e) => setForm((p) => ({ ...p, financialYearStart: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Financial Year End</label>
            <input
              type="date"
              value={form.financialYearEnd ? String(form.financialYearEnd).slice(0, 10) : ''}
              onChange={(e) => setForm((p) => ({ ...p, financialYearEnd: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Currency Code</label>
            <input
              value={form.currencyCode || 'INR'}
              maxLength={10}
              onChange={(e) => setForm((p) => ({ ...p, currencyCode: e.target.value.toUpperCase() }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent uppercase"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Currency Symbol</label>
            <input
              value={form.currencySymbol || '₹'}
              maxLength={5}
              onChange={(e) => setForm((p) => ({ ...p, currencySymbol: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
        </div>

        <h2 className="text-sm font-bold border-b pb-2 pt-2" style={{ borderColor: 'var(--color-border)' }}>Voucher Number Prefixes</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-sm">
          {[
            ['sales', 'Sales Invoice'],
            ['estimate', 'Estimate / Quote'],
            ['creditNote', 'Credit Note'],
            ['purchase', 'Purchase Bill'],
            ['debitNote', 'Debit Note'],
            ['paymentIn', 'Payment In'],
            ['paymentOut', 'Payment Out'],
            ['expense', 'Expense'],
            ['transfer', 'Stock Transfer'],
            ['salary', 'Salary Slip'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs font-semibold mb-1">{label}</label>
              <input
                value={form.prefixes?.[key] ?? ''}
                maxLength={20}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    prefixes: { ...(p.prefixes || {}), [key]: e.target.value },
                  }))
                }
                className="w-full px-2.5 py-1.5 border rounded bg-transparent font-mono text-xs"
                style={{ borderColor: 'var(--color-border)' }}
              />
            </div>
          ))}
        </div>

        <div className="pt-1">
          <label className="block text-xs font-semibold mb-1">Default Invoice Terms &amp; Conditions</label>
          <textarea
            rows={3}
            value={form.defaultTerms || ''}
            onChange={(e) => setForm((p) => ({ ...p, defaultTerms: e.target.value }))}
            className="w-full px-2.5 py-1.5 border rounded bg-transparent text-xs"
            style={{ borderColor: 'var(--color-border)' }}
          />
        </div>
      </div>
      )}

      {/* Bank & UPI */}
      {showBanks && (
      <div className="p-5 border space-y-3" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-base)' }}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Bank Accounts & UPI (for A4 Invoice QR)</h2>
          <button
            type="button"
            onClick={() => setForm((p) => ({ ...p, bankAccounts: [...(p.bankAccounts || []), { bankName: '', accountNumber: '', ifsc: '', upiId: '', isDefault: false }] }))}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border rounded cursor-pointer"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <Plus className="w-3.5 h-3.5" /> Add Bank
          </button>
        </div>
        {(form.bankAccounts || []).map((b, idx) => (
          <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 p-2.5 border rounded text-xs items-center" style={{ borderColor: 'var(--color-border)' }}>
            <input placeholder="Bank Name" value={b.bankName} onChange={(e) => { const arr = [...form.bankAccounts]; arr[idx].bankName = e.target.value; setForm((p) => ({ ...p, bankAccounts: arr })); }} className="px-2 py-1 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            <input placeholder="A/c Number" value={b.accountNumber} onChange={(e) => { const arr = [...form.bankAccounts]; arr[idx].accountNumber = e.target.value; setForm((p) => ({ ...p, bankAccounts: arr })); }} className="px-2 py-1 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            <input placeholder="IFSC" value={b.ifsc} onChange={(e) => { const arr = [...form.bankAccounts]; arr[idx].ifsc = e.target.value; setForm((p) => ({ ...p, bankAccounts: arr })); }} className="px-2 py-1 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            <input placeholder="UPI ID (for QR)" value={b.upiId} onChange={(e) => { const arr = [...form.bankAccounts]; arr[idx].upiId = e.target.value; setForm((p) => ({ ...p, bankAccounts: arr })); }} className="px-2 py-1 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1">
                <input type="checkbox" checked={b.isDefault} onChange={(e) => { const arr = form.bankAccounts.map((x, i) => ({ ...x, isDefault: i === idx ? e.target.checked : false })); setForm((p) => ({ ...p, bankAccounts: arr })); }} /> Default
              </label>
              <button type="button" onClick={() => setForm((p) => ({ ...p, bankAccounts: p.bankAccounts.filter((_, i) => i !== idx) }))} className="p-1 text-red-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Logo / Signature / Stamp Uploads */}
      {showAssets && (
      <div className="p-5 border grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-base)' }}>
        {[
          ['logoDataUrl', 'Company Logo (PNG/JPG)'],
          ['signatureDataUrl', 'Authorized Signature'],
          ['stampDataUrl', 'Company Seal / Stamp'],
        ].map(([field, label]) => (
          <div key={field} className="p-3 border rounded-lg space-y-2.5 flex flex-col justify-between" style={{ borderColor: 'var(--color-border)' }}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold">{label}</p>
              {form[field] && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, [field]: '' }))}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-red-500 border border-red-500/30 rounded hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              )}
            </div>
            <div className="h-20 border border-dashed rounded flex items-center justify-center bg-white/95 overflow-hidden p-1.5" style={{ borderColor: 'var(--color-border)' }}>
              {form[field] ? (
                <img src={form[field]} alt={label} className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="text-[11px] text-slate-400">No image uploaded</span>
              )}
            </div>
            <label
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 border rounded-md font-semibold cursor-pointer hover:bg-slate-500/10"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{form[field] ? 'Change Image' : 'Upload Image'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  handleImageUpload(field, e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        ))}
      </div>
      )}
    </form>
  );
}
