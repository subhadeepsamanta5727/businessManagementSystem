import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, CartesianGrid } from 'recharts';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Banknote, Package, Plus, Receipt, ShoppingCart, Sparkles, TrendingUp } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import KpiCard from '../components/Common/KpiCard';
import { formatCurrency, formatDate } from '../utils/format';
import { PageLoader } from '../components/Common/LoadingScreen';

const PIE_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

export default function DashboardPage() {
  const { user, can } = useAuth();
  const { publicBusiness } = useSettings();
  const sym = publicBusiness?.currencySymbol || '₹';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/reports/dashboard')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <PageLoader layout="dashboard" label="Loading live dashboard metrics..." />;
  }

  const k = data?.kpis || {};

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner */}
      <div
        className="erp-card p-5 flex flex-wrap items-center justify-between gap-4"
        style={{
          background: `linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 10%, var(--color-card-bg)), var(--color-card-bg) 65%)`,
        }}
      >
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-600">
              <Sparkles className="w-3 h-3" /> Live Tally Ledger
            </span>
            {k.pendingEstimates > 0 && (
              <Link to="/estimates" className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-600 hover:underline">
                {k.pendingEstimates} Open Estimate(s)
              </Link>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-2">
            Good day, {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
            Real-time overview of {publicBusiness?.companyName} — GST, stock &amp; cash flow
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {can('sales', 'create') && (
            <Link to="/sales?new=1" className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold">
              <Plus className="w-3.5 h-3.5" /> New Sale
            </Link>
          )}
          {can('estimates', 'create') && (
            <Link
              to="/estimates?new=1"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border rounded-lg hover:bg-slate-500/10"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Estimate
            </Link>
          )}
          {can('payments', 'create') && (
            <Link
              to="/payments?new=1"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border rounded-lg hover:bg-slate-500/10"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Payment
            </Link>
          )}
          {can('expenses', 'create') && (
            <Link
              to="/expenses?new=1"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border rounded-lg hover:bg-slate-500/10"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Expense
            </Link>
          )}
        </div>
      </div>

      {/* RBAC-Aware KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {k.salesAllTime !== null && (
          <KpiCard
            title="Total Sales"
            value={formatCurrency(k.salesAllTime, sym)}
            subtitle={`This month: ${formatCurrency(k.salesMonth, sym)}`}
            icon={Receipt}
            tone="primary"
          />
        )}
        {k.purchasesAllTime !== null && (
          <KpiCard
            title="Total Purchases"
            value={formatCurrency(k.purchasesAllTime, sym)}
            subtitle={`This month: ${formatCurrency(k.purchasesMonth, sym)}`}
            trendColor="text-slate-500"
            icon={ShoppingCart}
            tone="violet"
          />
        )}
        {k.toReceive !== null && (
          <KpiCard
            title="To Collect (Debtors)"
            value={formatCurrency(k.toReceive, sym)}
            subtitle="Customer receivables"
            trendColor="text-emerald-600"
            icon={ArrowDownLeft}
            tone="accent"
          />
        )}
        {k.toPay !== null && (
          <KpiCard
            title="To Pay (Creditors)"
            value={formatCurrency(k.toPay, sym)}
            subtitle="Supplier payables"
            trendColor="text-amber-600"
            icon={ArrowUpRight}
            tone="amber"
          />
        )}
        {k.cashBalance !== null && (
          <KpiCard
            title="Cash & Bank"
            value={formatCurrency((k.cashBalance || 0) + (k.bankBalance || 0), sym)}
            subtitle={`Cash: ${formatCurrency(k.cashBalance, sym)} | Bank: ${formatCurrency(k.bankBalance, sym)}`}
            trendColor="text-blue-600"
            icon={Banknote}
            tone="primary"
          />
        )}
        {k.netGstPayable !== null && (
          <KpiCard
            title="Net GST Liability"
            value={formatCurrency(k.netGstPayable, sym)}
            subtitle="Output GST minus Input ITC"
            trendColor={k.netGstPayable > 0 ? 'text-amber-600' : 'text-emerald-600'}
            icon={TrendingUp}
            tone="amber"
          />
        )}
        {k.stockValue !== null && (
          <KpiCard
            title="Stock Valuation"
            value={formatCurrency(k.stockValue, sym)}
            subtitle={`${k.lowStockCount} low-stock item(s)`}
            trendColor={k.lowStockCount > 0 ? 'text-red-500' : 'text-emerald-600'}
            icon={Package}
            tone={k.lowStockCount > 0 ? 'rose' : 'accent'}
          />
        )}
        {k.expensesAllTime !== null && (
          <KpiCard
            title="Expenses"
            value={formatCurrency(k.expensesAllTime, sym)}
            subtitle={`This month: ${formatCurrency(k.expensesMonth, sym)}`}
            trendColor="text-slate-500"
            icon={AlertTriangle}
            tone="rose"
          />
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="erp-card lg:col-span-2 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold">6-Month Cash Flow</h2>
              <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>Sales vs Purchases vs Operational Expenses</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.trend || []}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatCurrency(val, sym)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="sales" name="Sales" fill="#2563eb" radius={[5, 5, 0, 0]} />
                <Bar dataKey="purchase" name="Purchase" fill="#10b981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#f59e0b" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="erp-card p-5">
          <h2 className="text-sm font-bold mb-1">Expense Breakdown</h2>
          <p className="text-[11px] mb-3" style={{ color: 'var(--color-text-muted)' }}>Distribution by category</p>
          {(data?.expenseBreakdown || []).length === 0 ? (
            <p className="text-xs opacity-60 py-16 text-center">No expenses recorded yet.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.expenseBreakdown}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={4}
                  >
                    {data.expenseBreakdown.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatCurrency(val, sym)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Action Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {can('sales', 'view') && (
          <div className="erp-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold">Pending / Unpaid Sales Invoices</h2>
              <Link to="/sales" className="text-xs font-semibold hover:underline" style={{ color: 'var(--color-primary)' }}>
                Open Register →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left opacity-70" style={{ borderColor: 'var(--color-border)' }}>
                    <th className="py-2">Invoice #</th>
                    <th className="py-2">Customer</th>
                    <th className="py-2">Due</th>
                    <th className="py-2 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.overdueSales || []).map((inv) => (
                    <tr key={inv._id} className="border-b last:border-b-0" style={{ borderColor: 'var(--color-border)' }}>
                      <td className="py-2.5 font-mono font-semibold">{inv.voucherNo}</td>
                      <td className="py-2.5 truncate max-w-[160px]">{inv.partyName}</td>
                      <td className="py-2.5">{formatDate(inv.dueDate || inv.date)}</td>
                      <td className="py-2.5 text-right font-bold text-amber-600">{formatCurrency(inv.balanceAmount, sym)}</td>
                    </tr>
                  ))}
                  {(data?.overdueSales || []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center opacity-60">All invoices settled!</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {can('items', 'view') && (
          <div className="erp-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold">Low Stock Alerts</h2>
              <Link to="/items" className="text-xs font-semibold hover:underline" style={{ color: 'var(--color-primary)' }}>
                Manage Stock →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left opacity-70" style={{ borderColor: 'var(--color-border)' }}>
                    <th className="py-2">Item Name</th>
                    <th className="py-2 text-right">In Stock</th>
                    <th className="py-2 text-right">Alert Threshold</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.lowStockItems || []).map((it) => (
                    <tr key={it._id} className="border-b last:border-b-0" style={{ borderColor: 'var(--color-border)' }}>
                      <td className="py-2.5 font-medium">{it.name}</td>
                      <td className="py-2.5 text-right">
                        <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-500 font-bold">{it.currentStock}</span>
                      </td>
                      <td className="py-2.5 text-right">{it.lowStockThreshold}</td>
                    </tr>
                  ))}
                  {(data?.lowStockItems || []).length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-8 text-center opacity-60">Stock levels are healthy.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
