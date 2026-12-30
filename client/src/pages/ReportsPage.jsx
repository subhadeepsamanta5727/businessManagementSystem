import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgePercent,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Landmark,
  Package,
  RefreshCw,
  Scale,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import KpiCard from '../components/Common/KpiCard';
import { formatCurrency, formatDate } from '../utils/format';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getFyStartYear(date = new Date()) {
  return date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
}

function getFyQuarter(date = new Date()) {
  return Math.floor(((date.getMonth() + 9) % 12) / 3) + 1;
}

function getMonthsInFy(fyStart, currentMonthKey) {
  return Array.from({ length: 12 }, (_, idx) => {
    const calMonth = (3 + idx) % 12;
    const calYear = idx < 9 ? fyStart : fyStart + 1;
    const key = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
    return {
      value: key,
      label: `${SHORT_MONTHS[calMonth]} ${calYear}${key === currentMonthKey ? ' (This Month)' : ''}`,
      from: formatYMD(new Date(calYear, calMonth, 1)),
      to: formatYMD(new Date(calYear, calMonth + 1, 0)),
    };
  });
}

function getQuartersInFy(fyStart, currentFyStart, currentQ) {
  const defs = [
    { q: 1, title: `Q1 (Apr – Jun ${fyStart})`, startMonth: 3, startYear: fyStart, endMonth: 5, endYear: fyStart },
    { q: 2, title: `Q2 (Jul – Sep ${fyStart})`, startMonth: 6, startYear: fyStart, endMonth: 8, endYear: fyStart },
    { q: 3, title: `Q3 (Oct – Dec ${fyStart})`, startMonth: 9, startYear: fyStart, endMonth: 11, endYear: fyStart },
    { q: 4, title: `Q4 (Jan – Mar ${fyStart + 1})`, startMonth: 0, startYear: fyStart + 1, endMonth: 2, endYear: fyStart + 1 },
  ];
  return defs.map((d) => ({
    value: d.q,
    label: `${d.title}${fyStart === currentFyStart && d.q === currentQ ? ' (This Quarter)' : ''}`,
    from: formatYMD(new Date(d.startYear, d.startMonth, 1)),
    to: formatYMD(new Date(d.endYear, d.endMonth + 1, 0)),
  }));
}

function getYearPresets(currentFyStart, currentCalYear) {
  const fyItems = [currentFyStart + 1, currentFyStart, currentFyStart - 1, currentFyStart - 2, currentFyStart - 3].map((fy) => ({
    value: `FY:${fy}`,
    label: `FY ${fy}-${String((fy + 1) % 100).padStart(2, '0')} (Apr ${fy} – Mar ${fy + 1})${fy === currentFyStart ? ' (This Year)' : ''}`,
    from: `${fy}-04-01`,
    to: `${fy + 1}-03-31`,
  }));
  const cyItems = [currentCalYear, currentCalYear - 1, currentCalYear - 2].map((cy) => ({
    value: `CY:${cy}`,
    label: `Calendar Year ${cy} (Jan – Dec ${cy})${cy === currentCalYear ? ' (Current CY)' : ''}`,
    from: `${cy}-01-01`,
    to: `${cy}-12-31`,
  }));
  return [...fyItems, ...cyItems];
}

const TABS = [
  { id: 'daybook', label: 'Day Book', icon: BookOpen },
  { id: 'cashbank', label: 'Cash & Bank Book', icon: Landmark },
  { id: 'trial', label: 'Trial Balance', icon: Scale },
  { id: 'pnl', label: 'P&L & Balance Sheet', icon: TrendingUp },
  { id: 'billprofit', label: 'Bill-Wise Profit', icon: BadgePercent },
  { id: 'gst', label: 'GST (GSTR-1 & 3B)', icon: FileSpreadsheet },
  { id: 'stock', label: 'Stock Summary', icon: Package },
  { id: 'aging', label: 'Party Aging', icon: Clock },
  { id: 'audit', label: 'Audit Logs', icon: ShieldCheck },
];

const VOUCHER_BADGE_CLASSES = {
  sales: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
  purchase: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
  payment_in: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
  payment_out: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
  credit_note: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
  debit_note: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400',
  expense: 'bg-orange-500/12 text-orange-600 dark:text-orange-400',
  salary: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
};

function VoucherBadge({ type }) {
  const key = String(type || '').toLowerCase();
  const cls = VOUCHER_BADGE_CLASSES[key] || 'bg-slate-500/12 text-slate-600 dark:text-slate-300';
  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${cls}`}>
      {String(type || '-').replace(/_/g, ' ')}
    </span>
  );
}

export default function ReportsPage() {
  const { can } = useAuth();
  const { publicBusiness } = useSettings();
  const { pushToast } = useToast();
  const sym = publicBusiness?.currencySymbol || '₹';

  const now = useMemo(() => new Date(), []);
  const currentFyStart = useMemo(() => getFyStartYear(now), [now]);
  const currentQuarter = useMemo(() => getFyQuarter(now), [now]);
  const currentMonthKey = useMemo(() => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`, [now]);
  const currentCalYear = now.getFullYear();

  const [tab, setTab] = useState('daybook');
  const [cashAccountFilter, setCashAccountFilter] = useState('all');
  const [periodMode, setPeriodMode] = useState('all');
  const [fyYear, setFyYear] = useState(currentFyStart);
  const [monthKey, setMonthKey] = useState(currentMonthKey);
  const [quarterNum, setQuarterNum] = useState(currentQuarter);
  const [yearPreset, setYearPreset] = useState(`FY:${currentFyStart}`);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);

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
  const yearPresetOptions = useMemo(() => getYearPresets(currentFyStart, currentCalYear), [currentFyStart, currentCalYear]);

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
      const targetKey = `FY:${currentFyStart}`;
      const preset = yearPresetOptions.find((y) => y.value === targetKey) || yearPresetOptions[0];
      setYearPreset(preset.value);
      setFrom(preset.from);
      setTo(preset.to);
    }
  };

  const handleFyYearChange = (nextFy) => {
    const fy = Number(nextFy);
    setFyYear(fy);
    if (periodMode === 'monthly') {
      const prevIdx = Math.max(0, monthOptions.findIndex((m) => m.value === monthKey));
      const nextList = getMonthsInFy(fy, currentMonthKey);
      const picked = nextList[prevIdx] || nextList[0];
      setMonthKey(picked.value);
      setFrom(picked.from);
      setTo(picked.to);
    } else if (periodMode === 'quarterly') {
      const nextList = getQuartersInFy(fy, currentFyStart, currentQuarter);
      const picked = nextList.find((q) => q.value === quarterNum) || nextList[0];
      setFrom(picked.from);
      setTo(picked.to);
    }
  };

  const handleMonthChange = (nextKey) => {
    setMonthKey(nextKey);
    const picked = monthOptions.find((m) => m.value === nextKey);
    if (picked) {
      setFrom(picked.from);
      setTo(picked.to);
    }
  };

  const handleQuarterChange = (nextQ) => {
    const q = Number(nextQ);
    setQuarterNum(q);
    const picked = quarterOptions.find((item) => item.value === q);
    if (picked) {
      setFrom(picked.from);
      setTo(picked.to);
    }
  };

  const handleYearPresetChange = (nextPreset) => {
    setYearPreset(nextPreset);
    const picked = yearPresetOptions.find((item) => item.value === nextPreset);
    if (picked) {
      setFrom(picked.from);
      setTo(picked.to);
    }
  };

  const loadReport = useCallback(async () => {
    setLoadingReport(true);
    try {
      const qs = `?from=${from}&to=${to}`;
      if (tab === 'daybook') setData(await api.get(`/api/reports/daybook${qs}`));
      else if (tab === 'cashbank') setData(await api.get(`/api/reports/cash-bank${qs}&account=${cashAccountFilter}`));
      else if (tab === 'trial') setData(await api.get(`/api/reports/trial-balance${qs}`));
      else if (tab === 'pnl') setData(await api.get(`/api/reports/financial-statements${qs}`));
      else if (tab === 'billprofit') setData(await api.get(`/api/reports/bill-profit${qs}`));
      else if (tab === 'gst') setData(await api.get(`/api/reports/gst-summary${qs}`));
      else if (tab === 'stock') setData(await api.get('/api/reports/stock-summary'));
      else if (tab === 'aging') setData(await api.get('/api/reports/party-aging'));
      else if (tab === 'audit') setData(await api.get(`/api/reports/audit-logs${qs}`));
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setLoadingReport(false);
    }
  }, [tab, cashAccountFilter, from, to, pushToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const canExport = can('reports', 'export');

  const daybookTotals = useMemo(() => {
    const entries = data?.entries || [];
    return entries.reduce(
      (acc, e) => {
        acc.debit += Number(e.debit || 0);
        acc.credit += Number(e.credit || 0);
        return acc;
      },
      { debit: 0, credit: 0, count: entries.length }
    );
  }, [data]);

  const trialTotals = useMemo(() => {
    const rows = data?.rows || [];
    return rows.reduce(
      (acc, r) => {
        acc.closingDr += Number(r.closingDebit || 0);
        acc.closingCr += Number(r.closingCredit || 0);
        return acc;
      },
      { closingDr: 0, closingCr: 0, heads: rows.length }
    );
  }, [data]);

  return (
    <div className="space-y-4">
      {/* Executive Reports & Filter Header Card */}
      <div
        className="erp-card p-4 sm:p-5 relative overflow-hidden"
        style={{
          background:
            'linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 7%, var(--color-card-bg)), var(--color-card-bg) 62%)',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute top-0 inset-x-0 h-[3px]"
          style={{ background: 'linear-gradient(90deg, var(--color-primary), var(--color-accent))' }}
        />

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight">Tally Financial, GST &amp; Stock Reports</h1>
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-primary) 10%, var(--color-card-bg))',
                  borderColor: 'color-mix(in srgb, var(--color-primary) 25%, var(--color-border))',
                  color: 'var(--color-primary)',
                }}
              >
                <Calendar className="w-3 h-3" />
                {from || to ? `${from ? formatDate(from) : 'Start'} → ${to ? formatDate(to) : 'Today'}` : 'All Time'}
              </span>
            </div>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              Double-entry ledgers, Trial Balance, P&amp;L, Balance Sheet &amp; GST registers with live XLSX / CSV export
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 text-xs">
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <select
                aria-label="Report period mode"
                value={periodMode}
                onChange={(e) => applyPeriodMode(e.target.value)}
                className="px-2.5 py-1.5 border rounded-lg font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
              >
                <option value="all">All Time</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom Range</option>
              </select>

              {periodMode === 'monthly' && (
                <>
                  <select
                    aria-label="Select month"
                    value={monthKey}
                    onChange={(e) => handleMonthChange(e.target.value)}
                    className="px-2.5 py-1.5 border rounded-lg cursor-pointer"
                    style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                  >
                    {monthOptions.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Select financial year"
                    value={fyYear}
                    onChange={(e) => handleFyYearChange(e.target.value)}
                    className="px-2.5 py-1.5 border rounded-lg cursor-pointer"
                    style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                  >
                    {fyOptions.map((fy) => (
                      <option key={fy.value} value={fy.value}>{fy.label}</option>
                    ))}
                  </select>
                </>
              )}

              {periodMode === 'quarterly' && (
                <>
                  <select
                    aria-label="Select quarter"
                    value={quarterNum}
                    onChange={(e) => handleQuarterChange(e.target.value)}
                    className="px-2.5 py-1.5 border rounded-lg cursor-pointer"
                    style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                  >
                    {quarterOptions.map((q) => (
                      <option key={q.value} value={q.value}>{q.label}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Select financial year"
                    value={fyYear}
                    onChange={(e) => handleFyYearChange(e.target.value)}
                    className="px-2.5 py-1.5 border rounded-lg cursor-pointer"
                    style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                  >
                    {fyOptions.map((fy) => (
                      <option key={fy.value} value={fy.value}>{fy.label}</option>
                    ))}
                  </select>
                </>
              )}

              {periodMode === 'yearly' && (
                <select
                  aria-label="Select year"
                  value={yearPreset}
                  onChange={(e) => handleYearPresetChange(e.target.value)}
                  className="px-2.5 py-1.5 border rounded-lg cursor-pointer"
                  style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                >
                  {yearPresetOptions.map((yr) => (
                    <option key={yr.value} value={yr.value}>{yr.label}</option>
                  ))}
                </select>
              )}

              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  aria-label="From date"
                  value={from}
                  onChange={(e) => {
                    setPeriodMode('custom');
                    setFrom(e.target.value);
                  }}
                  className="px-2 py-1.5 border rounded-lg"
                  style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                />
                <span className="opacity-65">to</span>
                <input
                  type="date"
                  aria-label="To date"
                  value={to}
                  onChange={(e) => {
                    setPeriodMode('custom');
                    setTo(e.target.value);
                  }}
                  className="px-2 py-1.5 border rounded-lg"
                  style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                />
              </div>

              <button
                type="button"
                onClick={loadReport}
                disabled={loadingReport}
                title="Refresh current report"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border rounded-lg font-semibold cursor-pointer hover:bg-slate-500/10 disabled:opacity-60"
                style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingReport ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                ['all', 'All'],
                ['monthly', 'This Month'],
                ['quarterly', 'This Quarter'],
                ['yearly', 'This Year'],
              ].map(([modeKey, lbl]) => {
                const isActive =
                  (modeKey === 'all' && periodMode === 'all') ||
                  (modeKey === 'monthly' && periodMode === 'monthly' && monthKey === currentMonthKey) ||
                  (modeKey === 'quarterly' && periodMode === 'quarterly' && fyYear === currentFyStart && quarterNum === currentQuarter) ||
                  (modeKey === 'yearly' && periodMode === 'yearly' && yearPreset === `FY:${currentFyStart}`);
                return (
                  <button
                    key={modeKey}
                    type="button"
                    onClick={() => applyPeriodMode(modeKey)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all ${
                      isActive ? 'text-white shadow-xs' : 'hover:bg-slate-500/10'
                    }`}
                    style={
                      isActive
                        ? { backgroundColor: 'var(--color-primary)', borderColor: 'var(--color-primary)' }
                        : { backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }
                    }
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Report Selector Tab Strip */}
      <div className="erp-card p-1.5 flex flex-wrap gap-1.5">
        {TABS.filter((t) => t.id !== 'audit' || can('auditLogs', 'view')).map((t) => {
          const IconComp = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-all ${
                active ? 'text-white shadow-xs' : 'hover:bg-slate-500/10 opacity-85 hover:opacity-100'
              }`}
              style={active ? { backgroundColor: 'var(--color-primary)' } : undefined}
            >
              <IconComp className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'daybook' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <KpiCard title="Ledger Entries" value={daybookTotals.count} subtitle="Posted journal lines" icon={BookOpen} tone="primary" trendColor="opacity-70" />
            <KpiCard title="Total Debit (Dr)" value={formatCurrency(daybookTotals.debit, sym)} subtitle="Inflow / Receivables" icon={TrendingUp} tone="accent" />
            <KpiCard title="Total Credit (Cr)" value={formatCurrency(daybookTotals.credit, sym)} subtitle="Outflow / Payables" icon={Scale} tone="violet" trendColor="text-violet-600 dark:text-violet-400" />
          </div>
          <SheetGrid
            title="Day Book"
            data={data?.entries || []}
            canExport={canExport}
            exportFilename="daybook"
            columns={[
              { key: 'date', label: 'Date', width: 110, accessor: (r) => formatDate(r.date) },
              { key: 'voucherType', label: 'Type', width: 120, render: (r) => <VoucherBadge type={r.voucherType} /> },
              { key: 'voucherNo', label: 'Voucher No', width: 130, render: (r) => <span className="font-mono font-semibold">{r.voucherNo}</span> },
              { key: 'accountName', label: 'Ledger Account', width: 190 },
              { key: 'narration', label: 'Particulars / Narration', width: 250 },
              { key: 'debit', label: 'Debit (Dr)', align: 'right', width: 120, render: (r) => (r.debit > 0 ? <span className="text-emerald-600 font-semibold tabular-nums">{formatCurrency(r.debit, sym)}</span> : '-') },
              { key: 'credit', label: 'Credit (Cr)', align: 'right', width: 120, render: (r) => (r.credit > 0 ? <span className="text-rose-500 font-semibold tabular-nums">{formatCurrency(r.credit, sym)}</span> : '-') },
            ]}
          />
        </div>
      )}

      {tab === 'cashbank' && data?.summary && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <KpiCard title="Cash-in-Hand (1001)" value={formatCurrency(data.summary.cashBalance, sym)} subtitle="Physical cash ledger" icon={Landmark} tone="accent" />
            <KpiCard title="Bank Account (1002)" value={formatCurrency(data.summary.bankBalance, sym)} subtitle="Bank / UPI / NEFT ledger" icon={Landmark} tone="primary" trendColor="text-blue-600 dark:text-blue-400" />
            <KpiCard title="Total Cash & Bank" value={formatCurrency(data.summary.cashBalance + data.summary.bankBalance, sym)} subtitle="Liquid balance" icon={Scale} tone="violet" trendColor="text-violet-600 dark:text-violet-400" />
          </div>

          <div className="flex items-center justify-end gap-1.5 text-xs">
            {[
              ['all', 'All Accounts'],
              ['cash', 'Cash Only'],
              ['bank', 'Bank Only'],
            ].map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCashAccountFilter(k)}
                className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer transition-colors ${
                  cashAccountFilter === k ? 'text-white' : 'hover:bg-slate-500/10'
                }`}
                style={
                  cashAccountFilter === k
                    ? { backgroundColor: 'var(--color-primary)', borderColor: 'var(--color-primary)' }
                    : { backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }
                }
              >
                {lbl}
              </button>
            ))}
          </div>

          <SheetGrid
            title="Cash & Bank Book"
            data={data.rows || []}
            canExport={canExport}
            exportFilename="cash-bank-book"
            columns={[
              { key: 'date', label: 'Date', width: 110, accessor: (r) => formatDate(r.date) },
              { key: 'accountName', label: 'Account', width: 150 },
              { key: 'voucherType', label: 'Type', width: 120, render: (r) => <VoucherBadge type={r.voucherType} /> },
              { key: 'voucherNo', label: 'Voucher No', width: 130, render: (r) => <span className="font-mono font-semibold">{r.voucherNo}</span> },
              { key: 'narration', label: 'Particulars', width: 240 },
              { key: 'debit', label: 'Inflow (Dr)', align: 'right', width: 120, render: (r) => (r.debit > 0 ? <span className="text-emerald-600 font-semibold tabular-nums">{formatCurrency(r.debit, sym)}</span> : '-') },
              { key: 'credit', label: 'Outflow (Cr)', align: 'right', width: 120, render: (r) => (r.credit > 0 ? <span className="text-rose-500 font-semibold tabular-nums">{formatCurrency(r.credit, sym)}</span> : '-') },
              { key: 'runningBalance', label: 'Running Bal', align: 'right', width: 130, render: (r) => <strong className="tabular-nums">{formatCurrency(r.runningBalance, sym)}</strong> },
            ]}
          />
        </div>
      )}

      {tab === 'trial' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <KpiCard title="Active Ledger Heads" value={trialTotals.heads} subtitle="Accounts with activity" icon={Scale} tone="primary" trendColor="opacity-70" />
            <KpiCard title="Total Closing Debit (Dr)" value={formatCurrency(trialTotals.closingDr, sym)} subtitle="Assets & Expenses" icon={TrendingUp} tone="accent" />
            <KpiCard
              title="Total Closing Credit (Cr)"
              value={formatCurrency(trialTotals.closingCr, sym)}
              subtitle={
                Math.abs(trialTotals.closingDr - trialTotals.closingCr) < 0.05
                  ? '✓ Trial Balance Tallied (Dr = Cr)'
                  : `Diff: ${formatCurrency(Math.abs(trialTotals.closingDr - trialTotals.closingCr), sym)}`
              }
              icon={CheckCircle2}
              tone={Math.abs(trialTotals.closingDr - trialTotals.closingCr) < 0.05 ? 'accent' : 'amber'}
              trendColor={Math.abs(trialTotals.closingDr - trialTotals.closingCr) < 0.05 ? 'text-emerald-600' : 'text-amber-600'}
            />
          </div>
          <SheetGrid
            title="Trial Balance"
            data={data?.rows || []}
            canExport={canExport}
            exportFilename="trial-balance"
            columns={[
              { key: 'code', label: 'Code', width: 80, render: (r) => <span className="font-mono opacity-80">{r.code}</span> },
              { key: 'name', label: 'Account Head', width: 210, render: (r) => <strong>{r.name}</strong> },
              { key: 'group', label: 'Tally Group', width: 160 },
              { key: 'nature', label: 'Nature', width: 105, render: (r) => <VoucherBadge type={r.nature} /> },
              { key: 'totalDebit', label: 'Total Dr', align: 'right', width: 120, render: (r) => <span className="tabular-nums">{formatCurrency(r.totalDebit, sym)}</span> },
              { key: 'totalCredit', label: 'Total Cr', align: 'right', width: 120, render: (r) => <span className="tabular-nums">{formatCurrency(r.totalCredit, sym)}</span> },
              { key: 'closingDebit', label: 'Closing Dr', align: 'right', width: 120, render: (r) => (r.closingDebit > 0 ? <strong className="text-emerald-600 tabular-nums">{formatCurrency(r.closingDebit, sym)}</strong> : '-') },
              { key: 'closingCredit', label: 'Closing Cr', align: 'right', width: 120, render: (r) => (r.closingCredit > 0 ? <strong className="text-blue-600 dark:text-blue-400 tabular-nums">{formatCurrency(r.closingCredit, sym)}</strong> : '-') },
            ]}
          />
        </div>
      )}

      {tab === 'pnl' && data?.profitAndLoss && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard title="Total Income" value={formatCurrency(data.profitAndLoss.totalIncome, sym)} subtitle="Sales & direct revenues" icon={TrendingUp} tone="accent" />
            <KpiCard title="Total Expenses" value={formatCurrency(data.profitAndLoss.totalExpense, sym)} subtitle="COGS, operating & payroll" icon={BadgePercent} tone="amber" trendColor="text-amber-600" />
            <KpiCard
              title="Net Profit / (Loss)"
              value={formatCurrency(data.profitAndLoss.netProfit, sym)}
              subtitle={data.profitAndLoss.netProfit >= 0 ? 'Net surplus' : 'Net deficit'}
              icon={Scale}
              tone={data.profitAndLoss.netProfit >= 0 ? 'accent' : 'rose'}
              trendColor={data.profitAndLoss.netProfit >= 0 ? 'text-emerald-600' : 'text-red-500'}
            />
            <KpiCard title="Closing Stock Value" value={formatCurrency(data.profitAndLoss.closingStockValue, sym)} subtitle="Inventory valuation at cost" icon={Package} tone="primary" trendColor="text-blue-600 dark:text-blue-400" />
          </div>

          <SheetGrid
            title="Profit & Loss Ledger"
            data={data.profitAndLoss.rows || []}
            rowKey="code"
            canExport={canExport}
            exportFilename="profit-and-loss"
            columns={[
              { key: 'code', label: 'Code', width: 90, render: (r) => <span className="font-mono opacity-80">{r.code}</span> },
              { key: 'name', label: 'Account', width: 230, render: (r) => <strong>{r.name}</strong> },
              { key: 'group', label: 'Group', width: 170 },
              { key: 'type', label: 'P&L Side', width: 110, render: (r) => <VoucherBadge type={r.type} /> },
              { key: 'amount', label: 'Amount', align: 'right', width: 130, render: (r) => <strong className="tabular-nums">{formatCurrency(r.amount, sym)}</strong> },
            ]}
          />

          <SheetGrid
            title="Balance Sheet Accounts"
            data={data.balanceSheet?.rows || []}
            rowKey="code"
            canExport={canExport}
            exportFilename="balance-sheet"
            columns={[
              { key: 'code', label: 'Code', width: 90, render: (r) => <span className="font-mono opacity-80">{r.code}</span> },
              { key: 'name', label: 'Account', width: 230, render: (r) => <strong>{r.name}</strong> },
              { key: 'group', label: 'Group', width: 170 },
              { key: 'nature', label: 'Nature', width: 110, render: (r) => <VoucherBadge type={r.nature} /> },
              { key: 'amount', label: 'Balance', align: 'right', width: 130, render: (r) => <strong className="tabular-nums">{formatCurrency(r.amount, sym)}</strong> },
            ]}
          />
        </div>
      )}

      {tab === 'billprofit' && data?.summary && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard title="Taxable Sales" value={formatCurrency(data.summary.totalSales, sym)} subtitle="Excl. GST billing value" icon={FileSpreadsheet} tone="primary" trendColor="opacity-70" />
            <KpiCard title="Purchase Cost" value={formatCurrency(data.summary.totalCost, sym)} subtitle="Estimated COGS" icon={Package} tone="amber" trendColor="opacity-70" />
            <KpiCard
              title="Total Bill Profit"
              value={formatCurrency(data.summary.totalProfit, sym)}
              subtitle="Gross bill margin"
              icon={TrendingUp}
              tone={data.summary.totalProfit >= 0 ? 'accent' : 'rose'}
              trendColor={data.summary.totalProfit >= 0 ? 'text-emerald-600' : 'text-red-500'}
            />
            <KpiCard title="Avg Profit Margin" value={`${data.summary.avgMarginPct}%`} subtitle="Across posted invoices" icon={BadgePercent} tone="violet" trendColor="text-violet-600 dark:text-violet-400" />
          </div>

          <SheetGrid
            title="Bill-Wise Profit Register"
            data={data.rows || []}
            canExport={canExport}
            exportFilename="bill-wise-profit"
            columns={[
              { key: 'voucherNo', label: 'Invoice No', width: 130, render: (r) => <span className="font-mono font-semibold">{r.voucherNo}</span> },
              { key: 'date', label: 'Date', width: 110, accessor: (r) => formatDate(r.date) },
              { key: 'partyName', label: 'Customer', width: 200 },
              { key: 'itemCount', label: 'Items', align: 'right', width: 70 },
              { key: 'purchaseCost', label: 'Cost', align: 'right', width: 115, render: (r) => <span className="tabular-nums">{formatCurrency(r.purchaseCost, sym)}</span> },
              { key: 'taxableSale', label: 'Sale (Taxable)', align: 'right', width: 125, render: (r) => <span className="tabular-nums">{formatCurrency(r.taxableSale, sym)}</span> },
              {
                key: 'profit',
                label: 'Bill Profit',
                align: 'right',
                width: 120,
                render: (r) => (
                  <strong className={`tabular-nums ${r.profit >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {formatCurrency(r.profit, sym)}
                  </strong>
                ),
              },
              { key: 'marginPct', label: 'Margin %', align: 'right', width: 95, render: (r) => <span className="font-semibold">{r.marginPct}%</span> },
              { key: 'taxTotal', label: 'GST', align: 'right', width: 100, render: (r) => formatCurrency(r.taxTotal, sym) },
              { key: 'grandTotal', label: 'Bill Total', align: 'right', width: 120, render: (r) => <strong className="tabular-nums">{formatCurrency(r.grandTotal, sym)}</strong> },
            ]}
          />
        </div>
      )}

      {tab === 'gst' && data?.gstr3b && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="erp-card erp-card-hover p-4 relative overflow-hidden space-y-2">
              <div aria-hidden="true" className="absolute top-0 inset-x-0 h-[3px]" style={{ background: 'linear-gradient(90deg, var(--color-primary), transparent 80%)' }} />
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Output GST (Sales)</p>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/12 text-blue-600 dark:text-blue-400">GSTR-1</span>
              </div>
              <p className="text-xl font-extrabold tabular-nums">
                {formatCurrency(data.gstr3b.output.cgst + data.gstr3b.output.sgst + data.gstr3b.output.igst, sym)}
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] opacity-80">
                <span>CGST: <strong>{formatCurrency(data.gstr3b.output.cgst, sym)}</strong></span>
                <span>SGST: <strong>{formatCurrency(data.gstr3b.output.sgst, sym)}</strong></span>
                <span>IGST: <strong>{formatCurrency(data.gstr3b.output.igst, sym)}</strong></span>
              </div>
            </div>

            <div className="erp-card erp-card-hover p-4 relative overflow-hidden space-y-2">
              <div aria-hidden="true" className="absolute top-0 inset-x-0 h-[3px]" style={{ background: 'linear-gradient(90deg, #10b981, transparent 80%)' }} />
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Input ITC (Purchases &amp; Exp)</p>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/12 text-emerald-600">ITC Credit</span>
              </div>
              <p className="text-xl font-extrabold text-emerald-600 tabular-nums">
                {formatCurrency(data.gstr3b.inputItc.cgst + data.gstr3b.inputItc.sgst + data.gstr3b.inputItc.igst, sym)}
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] opacity-80">
                <span>CGST: <strong>{formatCurrency(data.gstr3b.inputItc.cgst, sym)}</strong></span>
                <span>SGST: <strong>{formatCurrency(data.gstr3b.inputItc.sgst, sym)}</strong></span>
                <span>IGST: <strong>{formatCurrency(data.gstr3b.inputItc.igst, sym)}</strong></span>
              </div>
            </div>

            <div className="erp-card erp-card-hover p-4 relative overflow-hidden space-y-2">
              <div aria-hidden="true" className="absolute top-0 inset-x-0 h-[3px]" style={{ background: 'linear-gradient(90deg, #f59e0b, transparent 80%)' }} />
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Net Payable (GSTR-3B)</p>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600">Net Tax</span>
              </div>
              <p className="text-xl font-extrabold text-amber-600 tabular-nums">
                {formatCurrency(data.gstr3b.netPayable.cgst + data.gstr3b.netPayable.sgst + data.gstr3b.netPayable.igst, sym)}
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] opacity-80">
                <span>CGST: <strong>{formatCurrency(data.gstr3b.netPayable.cgst, sym)}</strong></span>
                <span>SGST: <strong>{formatCurrency(data.gstr3b.netPayable.sgst, sym)}</strong></span>
                <span>IGST: <strong>{formatCurrency(data.gstr3b.netPayable.igst, sym)}</strong></span>
              </div>
            </div>
          </div>

          <SheetGrid
            title="GSTR-1 Outward Supplies"
            data={data.gstr1 || []}
            rowKey="voucherNo"
            canExport={canExport}
            exportFilename="gstr1-supplies"
            columns={[
              { key: 'voucherNo', label: 'Invoice No', width: 125, render: (r) => <span className="font-mono font-semibold">{r.voucherNo}</span> },
              { key: 'supplyType', label: 'B2B/B2C', width: 85, render: (r) => <VoucherBadge type={r.supplyType} /> },
              { key: 'date', label: 'Date', width: 105, accessor: (r) => formatDate(r.date) },
              { key: 'partyName', label: 'Party', width: 185 },
              { key: 'partyGstin', label: 'GSTIN', width: 150, render: (r) => <span className="font-mono text-[11px]">{r.partyGstin || '-'}</span> },
              { key: 'taxableTotal', label: 'Taxable', align: 'right', width: 110, render: (r) => formatCurrency(r.taxableTotal, sym) },
              { key: 'cgst', label: 'CGST', align: 'right', width: 95, render: (r) => formatCurrency(r.cgst, sym) },
              { key: 'sgst', label: 'SGST', align: 'right', width: 95, render: (r) => formatCurrency(r.sgst, sym) },
              { key: 'igst', label: 'IGST', align: 'right', width: 95, render: (r) => formatCurrency(r.igst, sym) },
              { key: 'grandTotal', label: 'Total', align: 'right', width: 115, render: (r) => <strong>{formatCurrency(r.grandTotal, sym)}</strong> },
            ]}
          />

          <SheetGrid
            title="HSN-Wise GST Summary (GSTR-1 Table 12)"
            data={data.hsnSummary || []}
            rowKey="hsnSac"
            canExport={canExport}
            exportFilename="hsn-gst-summary"
            columns={[
              { key: 'hsnSac', label: 'HSN / SAC', width: 120, render: (r) => <span className="font-mono font-semibold">{r.hsnSac}</span> },
              { key: 'qty', label: 'Total Qty', align: 'right', width: 100 },
              { key: 'taxable', label: 'Taxable Value', align: 'right', width: 130, render: (r) => formatCurrency(r.taxable, sym) },
              { key: 'cgst', label: 'CGST', align: 'right', width: 110, render: (r) => formatCurrency(r.cgst, sym) },
              { key: 'sgst', label: 'SGST', align: 'right', width: 110, render: (r) => formatCurrency(r.sgst, sym) },
              { key: 'igst', label: 'IGST', align: 'right', width: 110, render: (r) => formatCurrency(r.igst, sym) },
              { key: 'total', label: 'Total Value', align: 'right', width: 130, render: (r) => <strong>{formatCurrency(r.total, sym)}</strong> },
            ]}
          />
        </div>
      )}

      {tab === 'stock' && (
        <div className="space-y-2">
          {(from || to) && (
            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
              Note: Stock Summary shows current live inventory balances across warehouses.
            </p>
          )}
          <SheetGrid
            title="Stock Summary"
            data={data?.rows || []}
            canExport={canExport}
            exportFilename="stock-summary"
            columns={[
              { key: 'name', label: 'Item Name', width: 210, render: (r) => <strong>{r.name}</strong> },
              { key: 'sku', label: 'SKU', width: 110, render: (r) => <span className="font-mono text-[11px]">{r.sku || '-'}</span> },
              { key: 'hsnSac', label: 'HSN', width: 90, render: (r) => <span className="font-mono text-[11px]">{r.hsnSac || '-'}</span> },
              { key: 'currentStock', label: 'In Stock', align: 'right', width: 100, render: (r) => <span className="font-bold text-emerald-600 tabular-nums">{r.currentStock}</span> },
              { key: 'unit', label: 'Unit', width: 70 },
              { key: 'purchasePrice', label: 'Cost Rate', align: 'right', width: 110, render: (r) => formatCurrency(r.purchasePrice, sym) },
              { key: 'stockValue', label: 'Stock Value', align: 'right', width: 125, render: (r) => <strong className="tabular-nums">{formatCurrency(r.stockValue, sym)}</strong> },
              ...(publicBusiness?.enableMultiWarehouse
                ? [{ key: 'warehouses', label: 'Warehouse Breakdown', width: 230 }]
                : []),
            ]}
          />
        </div>
      )}

      {tab === 'aging' && (
        <div className="space-y-2">
          {(from || to) && (
            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
              Note: Party Aging shows current unpaid receivables and payables as of today.
            </p>
          )}
          <SheetGrid
            title="Party Outstanding Aging"
            data={data?.rows || []}
            rowKey="partyName"
            canExport={canExport}
            exportFilename="party-aging"
            columns={[
              { key: 'partyName', label: 'Party', width: 210, render: (r) => <strong>{r.partyName}</strong> },
              { key: 'type', label: 'Type', width: 110, render: (r) => <VoucherBadge type={r.type} /> },
              { key: 'd0_30', label: '0–30 Days', align: 'right', width: 115, render: (r) => formatCurrency(r.d0_30, sym) },
              { key: 'd31_60', label: '31–60 Days', align: 'right', width: 115, render: (r) => formatCurrency(r.d31_60, sym) },
              { key: 'd61_90', label: '61–90 Days', align: 'right', width: 115, render: (r) => <span className={r.d61_90 > 0 ? 'text-amber-600 font-semibold' : ''}>{formatCurrency(r.d61_90, sym)}</span> },
              { key: 'd90Plus', label: '90+ Days', align: 'right', width: 115, render: (r) => <span className={r.d90Plus > 0 ? 'text-red-500 font-bold' : ''}>{formatCurrency(r.d90Plus, sym)}</span> },
              { key: 'total', label: 'Total Due', align: 'right', width: 125, render: (r) => <strong className="tabular-nums">{formatCurrency(r.total, sym)}</strong> },
            ]}
          />
        </div>
      )}

      {tab === 'audit' && (
        <SheetGrid
          title="Security Audit Logs"
          data={data?.logs || []}
          canExport={canExport}
          exportFilename="audit-logs"
          columns={[
            { key: 'createdAt', label: 'Timestamp', width: 155, accessor: (r) => new Date(r.createdAt).toLocaleString('en-IN') },
            { key: 'userName', label: 'User', width: 160 },
            { key: 'module', label: 'Module', width: 125, render: (r) => <VoucherBadge type={r.module} /> },
            { key: 'action', label: 'Action', width: 110, render: (r) => <VoucherBadge type={r.action} /> },
            { key: 'summary', label: 'Summary', width: 320 },
            { key: 'ipAddress', label: 'IP', width: 120, render: (r) => <span className="font-mono text-[11px]">{r.ipAddress}</span> },
          ]}
        />
      )}
    </div>
  );
}
