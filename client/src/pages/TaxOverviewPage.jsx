import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowRight,
  Building2,
  Calculator,
  Calendar,
  Landmark,
  Percent,
  Power,
  Receipt,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import { formatCurrency, formatDate } from '../utils/format';
import {
  BUSINESS_TYPE_LABELS,
  getFyQuarter,
  getFyStartYear,
  getMonthsInFy,
  getQuartersInFy,
  getYearPresets,
} from '../utils/period';

export default function TaxOverviewPage() {
  const { can } = useAuth();
  const { publicBusiness, refreshPublicSettings } = useSettings();
  const { pushToast } = useToast();
  const sym = publicBusiness?.currencySymbol || '₹';

  const taxEnabled = publicBusiness?.enableTaxCenter !== false;
  const canToggleTax = can('businessSettings', 'edit');

  const now = useMemo(() => new Date(), []);
  const currentFyStart = useMemo(() => getFyStartYear(now), [now]);
  const currentQuarter = useMemo(() => getFyQuarter(now), [now]);
  const currentMonthKey = useMemo(() => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`, [now]);

  const [tab, setTab] = useState('gst');
  const [periodMode, setPeriodMode] = useState('yearly');
  const [fyYear, setFyYear] = useState(currentFyStart);
  const [monthKey, setMonthKey] = useState(currentMonthKey);
  const [quarterNum, setQuarterNum] = useState(currentQuarter);
  const [yearPreset, setYearPreset] = useState(`FY:${currentFyStart}`);
  const [from, setFrom] = useState(`${currentFyStart}-04-01`);
  const [to, setTo] = useState(`${currentFyStart + 1}-03-31`);
  const [data, setData] = useState(null);

  const fyOptions = useMemo(
    () =>
      [currentFyStart + 1, currentFyStart, currentFyStart - 1, currentFyStart - 2, currentFyStart - 3].map((fy) => ({
        value: fy,
        label: `FY ${fy}-${String((fy + 1) % 100).padStart(2, '0')}${fy === currentFyStart ? ' (This Year)' : ''}`,
      })),
    [currentFyStart]
  );
  const monthOptions = useMemo(() => getMonthsInFy(fyYear, currentMonthKey), [fyYear, currentMonthKey]);
  const quarterOptions = useMemo(() => getQuartersInFy(fyYear, currentFyStart, currentQuarter), [fyYear, currentFyStart, currentQuarter]);
  const yearPresetOptions = useMemo(() => getYearPresets(currentFyStart, now.getFullYear()), [currentFyStart, now]);

  const applyPeriodMode = (nextMode) => {
    setPeriodMode(nextMode);
    if (nextMode === 'all') {
      setFrom('');
      setTo('');
      return;
    }
    if (nextMode === 'monthly') {
      setFyYear(currentFyStart);
      const list = getMonthsInFy(currentFyStart, currentMonthKey);
      const cur = list.find((m) => m.value === currentMonthKey) || list[0];
      setMonthKey(cur.value);
      setFrom(cur.from);
      setTo(cur.to);
      return;
    }
    if (nextMode === 'quarterly') {
      setFyYear(currentFyStart);
      const list = getQuartersInFy(currentFyStart, currentFyStart, currentQuarter);
      const cur = list.find((q) => q.value === currentQuarter) || list[0];
      setQuarterNum(cur.value);
      setFrom(cur.from);
      setTo(cur.to);
      return;
    }
    if (nextMode === 'yearly') {
      const preset = yearPresetOptions.find((y) => y.value === `FY:${currentFyStart}`) || yearPresetOptions[0];
      setYearPreset(preset.value);
      setFrom(preset.from);
      setTo(preset.to);
    }
  };

  const loadData = useCallback(async () => {
    if (!taxEnabled) return;
    try {
      const res = await api.get(`/api/reports/tax-overview?from=${from}&to=${to}`);
      setData(res);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [taxEnabled, from, to, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleTax = async (enabled) => {
    try {
      await api.patch('/api/settings/business/tax-center', { enabled });
      await refreshPublicSettings();
      pushToast(`Tax Overview turned ${enabled ? 'ON' : 'OFF'}`);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  if (!taxEnabled) {
    return (
      <div className="erp-card p-8 text-center space-y-3 max-w-lg mx-auto mt-6">
        <div
          className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
          style={{ backgroundColor: 'color-mix(in srgb, var(--color-primary) 12%, transparent)', color: 'var(--color-primary)' }}
        >
          <Landmark className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold">Tax Overview Module is OFF</h2>
        <p className="text-xs opacity-70">
          Turn on Tax Overview in Settings to view GST net payable, Income Tax estimates, and Payroll PF/ESI/PT/TDS summaries in one place.
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          {canToggleTax && (
            <button
              type="button"
              onClick={() => handleToggleTax(true)}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" /> Turn On Tax Overview
            </button>
          )}
          <Link
            to="/settings?section=modules"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border rounded-lg hover:bg-slate-500/10"
            style={{ borderColor: 'var(--color-border)' }}
          >
            Open Module Settings
          </Link>
        </div>
      </div>
    );
  }

  const gst = data?.gst;
  const it = data?.incomeTax;
  const pr = data?.payrollStatutory;
  const bizTypeLabel = BUSINESS_TYPE_LABELS[data?.business?.businessType || publicBusiness?.businessType || 'pvt_ltd'] || 'Private Limited';

  const netGstPositive = Math.max(0, gst?.netPayable?.total || 0);
  const estIncomeTax = it?.totalEstimatedTax || 0;
  const payrollStat = pr?.grandTotal || 0;
  const combinedLiability = netGstPositive + estIncomeTax + payrollStat;
  const sharePct = (val) => (combinedLiability > 0 ? Math.round((val / combinedLiability) * 100) : 0);

  const activePeriodBadge = useMemo(() => {
    if (periodMode === 'all') return 'All Time';
    if (periodMode === 'monthly') {
      const m = monthOptions.find((x) => x.value === monthKey);
      return m ? m.label.replace(' (This Month)', '') : monthKey;
    }
    if (periodMode === 'quarterly') {
      const q = quarterOptions.find((x) => x.value === quarterNum);
      return q ? q.label.replace(' (This Quarter)', '') : `Q${quarterNum}`;
    }
    if (periodMode === 'yearly') {
      const y = yearPresetOptions.find((x) => x.value === yearPreset);
      return y ? y.label.split(' (')[0] : `FY ${fyYear}-${String((fyYear + 1) % 100).padStart(2, '0')}`;
    }
    return from || to ? `${from || '...'} to ${to || '...'}` : 'All Time';
  }, [periodMode, monthOptions, monthKey, quarterOptions, quarterNum, yearPresetOptions, yearPreset, fyYear, from, to]);

  const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
  const gstChartData = gst
    ? [
        { head: 'CGST', Output: r2(gst.output.cgst), 'Input ITC': r2(gst.inputTotal.cgst) },
        { head: 'SGST', Output: r2(gst.output.sgst), 'Input ITC': r2(gst.inputTotal.sgst) },
        { head: 'IGST', Output: r2(gst.output.igst), 'Input ITC': r2(gst.inputTotal.igst) },
      ]
    : [];

  return (
    <div className="space-y-5">
      {/* Executive Tax Header Banner */}
      <div
        className="erp-card p-5 flex flex-wrap items-start justify-between gap-4"
        style={{
          background: `linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 10%, var(--color-card-bg)), var(--color-card-bg) 68%)`,
        }}
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-700 dark:text-blue-400">
              <Building2 className="w-3 h-3" /> {bizTypeLabel}
            </span>
            {publicBusiness?.enableGst && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                GST ({publicBusiness.stateName}) • {activePeriodBadge}
              </span>
            )}
            {data?.business?.gstin && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-slate-500/10 opacity-85">
                GSTIN: {data.business.gstin}
              </span>
            )}
            {data?.business?.pan && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-slate-500/10 opacity-80">
                PAN: {data.business.pan}
              </span>
            )}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
              <Landmark className="w-5 h-5" style={{ color: 'var(--color-primary)' }} />
              Tax Overview
            </h1>
            <p className="text-xs mt-0.5 flex items-center gap-1.5" style={{ color: 'var(--color-text-muted)' }}>
              <Calendar className="w-3.5 h-3.5" />
              {from || to ? `${from ? formatDate(from) : 'Start'} – ${to ? formatDate(to) : 'Today'}` : 'All Time'} • Automatic GST, Income Tax &amp; Payroll summary
            </p>
          </div>
        </div>

        {/* Period Switcher + Quick Presets + Module ON/OFF */}
        <div className="flex flex-col items-end gap-2 text-xs">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <select
              aria-label="Tax period mode"
              value={periodMode}
              onChange={(e) => applyPeriodMode(e.target.value)}
              className="px-2.5 py-1.5 border rounded-lg font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
            >
              <option value="all">All Time</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>

            {periodMode === 'monthly' && (
              <select
                value={monthKey}
                onChange={(e) => {
                  setMonthKey(e.target.value);
                  const m = monthOptions.find((x) => x.value === e.target.value);
                  if (m) { setFrom(m.from); setTo(m.to); }
                }}
                className="px-2.5 py-1.5 border rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
              >
                {monthOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            )}

            {periodMode === 'quarterly' && (
              <select
                value={quarterNum}
                onChange={(e) => {
                  const qNum = Number(e.target.value);
                  setQuarterNum(qNum);
                  const q = quarterOptions.find((x) => x.value === qNum);
                  if (q) { setFrom(q.from); setTo(q.to); }
                }}
                className="px-2.5 py-1.5 border rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
              >
                {quarterOptions.map((q) => <option key={q.value} value={q.value}>{q.label}</option>)}
              </select>
            )}

            {(periodMode === 'monthly' || periodMode === 'quarterly') && (
              <select
                value={fyYear}
                onChange={(e) => {
                  const fy = Number(e.target.value);
                  setFyYear(fy);
                  if (periodMode === 'monthly') {
                    const idx = Math.max(0, monthOptions.findIndex((m) => m.value === monthKey));
                    const picked = getMonthsInFy(fy, currentMonthKey)[idx];
                    if (picked) { setMonthKey(picked.value); setFrom(picked.from); setTo(picked.to); }
                  } else {
                    const picked = getQuartersInFy(fy, currentFyStart, currentQuarter).find((q) => q.value === quarterNum);
                    if (picked) { setFrom(picked.from); setTo(picked.to); }
                  }
                }}
                className="px-2.5 py-1.5 border rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
              >
                {fyOptions.map((fy) => <option key={fy.value} value={fy.value}>{fy.label}</option>)}
              </select>
            )}

            {periodMode === 'yearly' && (
              <select
                value={yearPreset}
                onChange={(e) => {
                  setYearPreset(e.target.value);
                  const yr = yearPresetOptions.find((y) => y.value === e.target.value);
                  if (yr) { setFrom(yr.from); setTo(yr.to); }
                }}
                className="px-2.5 py-1.5 border rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
              >
                {yearPresetOptions.map((yr) => <option key={yr.value} value={yr.value}>{yr.label}</option>)}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              ['all', 'All'],
              ['monthly', 'This Month'],
              ['quarterly', 'This Quarter'],
              ['yearly', 'This Year'],
            ].map(([modeKey, lbl]) => {
              const active = periodMode === modeKey;
              return (
                <button
                  key={modeKey}
                  type="button"
                  onClick={() => applyPeriodMode(modeKey)}
                  className={`px-2.5 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors ${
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
        </div>
      </div>

      {/* 4 Styled Tax KPI Cards */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Tax Liability Mix */}
          <div className="erp-card erp-card-hover p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Total Tax Position</span>
              <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-500/10 text-slate-600 dark:text-slate-300">
                <Calculator className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xl font-extrabold tabular-nums">{formatCurrency(combinedLiability, sym)}</p>
            <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-slate-500/15">
              <div className="bg-amber-500" style={{ width: `${sharePct(netGstPositive)}%` }} />
              <div className="bg-blue-500" style={{ width: `${sharePct(estIncomeTax)}%` }} />
              <div className="bg-violet-500" style={{ width: `${sharePct(payrollStat)}%` }} />
            </div>
            <p className="text-[11px] opacity-70">
              GST {sharePct(netGstPositive)}% • Income {sharePct(estIncomeTax)}% • Payroll {sharePct(payrollStat)}%
            </p>
          </div>

          {/* Card 2: GST Net Payable */}
          <div className="erp-card erp-card-hover p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Net GST Payable</span>
              <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-amber-500/15 text-amber-600">
                <Receipt className="w-4 h-4" />
              </span>
            </div>
            <p className={`text-xl font-extrabold tabular-nums ${(gst?.netPayable?.total || 0) >= 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
              {formatCurrency(gst?.netPayable?.total || 0, sym)}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
              Out: <strong>{formatCurrency(gst?.output?.total || 0, sym)}</strong> • ITC: <strong className="text-emerald-600">{formatCurrency(gst?.inputTotal?.total || 0, sym)}</strong>
            </p>
          </div>

          {/* Card 3: Estimated Income Tax */}
          <div className="erp-card erp-card-hover p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Est. Income Tax</span>
              <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-blue-500/15 text-blue-600">
                <Percent className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xl font-extrabold text-blue-600 tabular-nums">
              {formatCurrency(estIncomeTax, sym)}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
              On Net Profit: <strong>{formatCurrency(it?.netProfit || 0, sym)}</strong> ({it?.effectiveRatePct || 0}% eff.)
            </p>
          </div>

          {/* Card 4: Payroll Statutory */}
          <div className="erp-card erp-card-hover p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Payroll Statutory</span>
              <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-violet-500/15 text-violet-600">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xl font-extrabold text-violet-600 tabular-nums">
              {formatCurrency(payrollStat, sym)}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
              PF: {formatCurrency(pr?.pfTotal || 0, sym)} • ESI: {formatCurrency(pr?.esiTotal || 0, sym)} • PT/TDS: {formatCurrency((pr?.professionalTax || 0) + (pr?.tds || 0), sym)}
            </p>
          </div>
        </div>
      )}

      {/* Pill Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          ['gst', '1. GST Summary', Receipt],
          ['income', '2. Income Tax Estimate', Percent],
          ['payroll', '3. Payroll Statutory (PF / ESI / PT / TDS)', Users],
        ].map(([id, label, IconComp]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border cursor-pointer transition-all ${
              tab === id ? 'text-white shadow-sm' : 'hover:bg-slate-500/10'
            }`}
            style={
              tab === id
                ? { backgroundColor: 'var(--color-primary)', borderColor: 'var(--color-primary)' }
                : { backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }
            }
          >
            <IconComp className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: GST SUMMARY */}
      {tab === 'gst' && gst && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* GST Output vs ITC Chart */}
            <div className="lg:col-span-7 erp-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold">Output GST vs Input Credit (CGST / SGST / IGST)</h2>
                <span className="text-[11px] opacity-65">Selected Period</span>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={gstChartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                    <XAxis dataKey="head" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => formatCurrency(v, sym)} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Output" fill="#f59e0b" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="Input ITC" fill="#10b981" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* GST Head Breakdown Card */}
            <div className="lg:col-span-5 erp-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <h2 className="text-sm font-bold">Net GST Breakup</h2>
                <div className="space-y-2 text-xs">
                  {[
                    ['CGST Net Payable', gst.netPayable.cgst, gst.output.cgst, gst.inputTotal.cgst],
                    ['SGST Net Payable', gst.netPayable.sgst, gst.output.sgst, gst.inputTotal.sgst],
                    ['IGST Net Payable', gst.netPayable.igst, gst.output.igst, gst.inputTotal.igst],
                  ].map(([lbl, netVal, outVal, inVal]) => (
                    <div key={lbl} className="p-2.5 border rounded-lg space-y-1" style={{ borderColor: 'var(--color-border)' }}>
                      <div className="flex justify-between items-center font-semibold">
                        <span>{lbl}</span>
                        <span className={netVal >= 0 ? 'text-amber-600' : 'text-emerald-600'}>{formatCurrency(netVal, sym)}</span>
                      </div>
                      <div className="flex justify-between text-[11px] opacity-70">
                        <span>Output: {formatCurrency(outVal, sym)}</span>
                        <span>ITC: {formatCurrency(inVal, sym)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                {gst.rcmTax > 0 && (
                  <div className="p-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 text-xs flex justify-between items-center">
                    <span className="font-semibold text-amber-700 dark:text-amber-400">Reverse Charge (RCM) Tax</span>
                    <strong className="text-amber-700 dark:text-amber-400">{formatCurrency(gst.rcmTax, sym)}</strong>
                  </div>
                )}
              </div>

              <Link
                to="/reports"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold hover:bg-slate-500/10"
                style={{ borderColor: 'var(--color-border)', color: 'var(--color-primary)' }}
              >
                Open Full GSTR-1 &amp; HSN Tables in Reports <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="erp-card overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b bg-slate-500/5 text-left" style={{ borderColor: 'var(--color-border)' }}>
                  <th className="p-3">GST Component</th>
                  <th className="p-3 text-right">Taxable Value</th>
                  <th className="p-3 text-right">CGST</th>
                  <th className="p-3 text-right">SGST</th>
                  <th className="p-3 text-right">IGST</th>
                  <th className="p-3 text-right">Total GST</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                <tr>
                  <td className="p-3 font-semibold">Output Tax (Sales − Credit Notes)</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.output.taxable, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.output.cgst, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.output.sgst, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.output.igst, sym)}</td>
                  <td className="p-3 text-right font-bold tabular-nums">{formatCurrency(gst.output.total, sym)}</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-emerald-600">Input ITC — Purchases − Debit Notes</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.inputPurchases.taxable, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.inputPurchases.cgst, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.inputPurchases.sgst, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.inputPurchases.igst, sym)}</td>
                  <td className="p-3 text-right font-semibold text-emerald-600 tabular-nums">{formatCurrency(gst.inputPurchases.total, sym)}</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-emerald-600">Input ITC — GST Expenses</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.inputExpenses.taxable, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.inputExpenses.cgst, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.inputExpenses.sgst, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(0, sym)}</td>
                  <td className="p-3 text-right font-semibold text-emerald-600 tabular-nums">{formatCurrency(gst.inputExpenses.total, sym)}</td>
                </tr>
                <tr className="bg-slate-500/[0.04] font-bold">
                  <td className="p-3">Net GST Payable / (Credit Carry-Forward)</td>
                  <td className="p-3 text-right">—</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.netPayable.cgst, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.netPayable.sgst, sym)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(gst.netPayable.igst, sym)}</td>
                  <td className={`p-3 text-right text-sm tabular-nums ${gst.netPayable.total >= 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {formatCurrency(gst.netPayable.total, sym)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: INCOME TAX ESTIMATE */}
      {tab === 'income' && it && (
        <div className="space-y-4">
          <div className="erp-card p-5 space-y-4 text-xs">
            <div className="border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
              <p className="font-bold text-sm flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                {it.regimeLabel}
              </p>
              <p className="opacity-70 mt-0.5">{it.note}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 border rounded-xl" style={{ borderColor: 'var(--color-border)' }}>
                <p className="opacity-70">Total Income</p>
                <p className="text-base font-bold text-emerald-600 mt-0.5">{formatCurrency(it.totalIncome, sym)}</p>
              </div>
              <div className="p-3 border rounded-xl" style={{ borderColor: 'var(--color-border)' }}>
                <p className="opacity-70">Total Expenses</p>
                <p className="text-base font-bold text-amber-600 mt-0.5">{formatCurrency(it.totalExpense, sym)}</p>
              </div>
              <div className="p-3 border rounded-xl" style={{ borderColor: 'var(--color-border)' }}>
                <p className="opacity-70">Net Profit (Taxable)</p>
                <p className="text-base font-bold mt-0.5">{formatCurrency(it.netProfit, sym)}</p>
              </div>
              <div className="p-3 border rounded-xl bg-blue-500/[0.06]" style={{ borderColor: 'var(--color-border)' }}>
                <p className="opacity-75">Total Est. Income Tax</p>
                <p className="text-base font-extrabold text-blue-600 mt-0.5">{formatCurrency(it.totalEstimatedTax, sym)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex justify-between items-center p-2.5 border rounded-lg" style={{ borderColor: 'var(--color-border)' }}>
                <span>Base Income Tax</span>
                <strong>{formatCurrency(it.baseTax, sym)}</strong>
              </div>
              <div className="flex justify-between items-center p-2.5 border rounded-lg" style={{ borderColor: 'var(--color-border)' }}>
                <span>Surcharge</span>
                <strong>{formatCurrency(it.surcharge, sym)}</strong>
              </div>
              <div className="flex justify-between items-center p-2.5 border rounded-lg" style={{ borderColor: 'var(--color-border)' }}>
                <span>Health &amp; Education Cess (4%)</span>
                <strong>{formatCurrency(it.cess, sym)}</strong>
              </div>
            </div>

            <div className="pt-1 space-y-2">
              <p className="font-bold text-xs uppercase tracking-wider opacity-75">
                Quarterly Advance Tax Schedule (Cumulative Target)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {it.advanceTaxSchedule.map((q) => (
                  <div key={q.installment} className="p-3 border rounded-xl space-y-2" style={{ borderColor: 'var(--color-border)' }}>
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-[11px]">{q.installment}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-600 font-bold">{q.cumulativePct}%</span>
                    </div>
                    <p className="font-extrabold text-sm tabular-nums">{formatCurrency(q.amount, sym)}</p>
                    <div className="h-1.5 w-full rounded-full bg-slate-500/15 overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full" style={{ width: `${q.cumulativePct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-[11px] opacity-65 pt-1">
              Note: Planning estimate calculated automatically from live Tally P&amp;L and Business Type. Confirm depreciation &amp; deductions with your CA before ITR filing.
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: PAYROLL STATUTORY */}
      {tab === 'payroll' && pr && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
            <div className="erp-card p-3.5 space-y-1">
              <p className="opacity-70">Total PF (Emp + Employer)</p>
              <p className="text-base font-extrabold">{formatCurrency(pr.pfTotal, sym)}</p>
              <p className="text-[11px] opacity-65">Emp: {formatCurrency(pr.pfEmployee, sym)} • Er: {formatCurrency(pr.employerPf, sym)}</p>
            </div>
            <div className="erp-card p-3.5 space-y-1">
              <p className="opacity-70">Total ESI (Emp + Employer)</p>
              <p className="text-base font-extrabold">{formatCurrency(pr.esiTotal, sym)}</p>
              <p className="text-[11px] opacity-65">Emp: {formatCurrency(pr.esiEmployee, sym)} • Er: {formatCurrency(pr.employerEsi, sym)}</p>
            </div>
            <div className="erp-card p-3.5 space-y-1">
              <p className="opacity-70">Professional Tax (PT)</p>
              <p className="text-base font-extrabold">{formatCurrency(pr.professionalTax, sym)}</p>
              <p className="text-[11px] opacity-65">Monthly state PT deduction</p>
            </div>
            <div className="erp-card p-3.5 space-y-1">
              <p className="opacity-70">Salary TDS</p>
              <p className="text-base font-extrabold">{formatCurrency(pr.tds, sym)}</p>
              <p className="text-[11px] opacity-65">Due 7th of following month</p>
            </div>
          </div>

          <SheetGrid
            title="Payroll Statutory Register"
            data={pr.rows || []}
            exportFilename="payroll-statutory-tax"
            canExport={can('reports', 'export')}
            columns={[
              { key: 'salaryNo', label: 'Salary No', width: 120 },
              { key: 'month', label: 'Month', width: 95 },
              { key: 'payDate', label: 'Pay Date', width: 110, accessor: (r) => formatDate(r.payDate) },
              { key: 'employeeName', label: 'Employee', width: 185 },
              { key: 'grossPay', label: 'Gross Pay', align: 'right', width: 115, render: (r) => formatCurrency(r.grossPay, sym) },
              { key: 'pfTotal', label: 'PF (Emp+Er)', align: 'right', width: 115, render: (r) => formatCurrency(r.pfTotal, sym) },
              { key: 'esiTotal', label: 'ESI (Emp+Er)', align: 'right', width: 115, render: (r) => formatCurrency(r.esiTotal, sym) },
              { key: 'professionalTax', label: 'Prof. Tax', align: 'right', width: 100, render: (r) => formatCurrency(r.professionalTax, sym) },
              { key: 'tds', label: 'TDS', align: 'right', width: 100, render: (r) => formatCurrency(r.tds, sym) },
              { key: 'totalStatutory', label: 'Total Statutory', align: 'right', width: 125, render: (r) => <strong>{formatCurrency(r.totalStatutory, sym)}</strong> },
            ]}
          />
        </div>
      )}
    </div>
  );
}
