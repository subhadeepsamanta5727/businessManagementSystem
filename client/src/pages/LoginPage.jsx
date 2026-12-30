import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Lock,
  Mail,
  Moon,
  Printer,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';

const HIGHLIGHTS = [
  'Tally-style Double-Entry Ledger & Trial Balance',
  'Indian GST (CGST / SGST / IGST) & HSN Summaries',
  'Google Sheets-style Inline Grids & XLSX Export',
  'Toggleable Multi-Warehouse & Role-Based Access Control',
];

const QUICK_PILLS = [
  { icon: FileSpreadsheet, label: 'Sheet Grids', sub: 'Excel-speed editing' },
  { icon: Printer, label: 'A4 & Thermal PDF', sub: '1-click WhatsApp share' },
  { icon: BarChart3, label: 'GST & Tax Hub', sub: 'GSTR-1 / 3B ready' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { siteSettings, setSiteSettings, publicBusiness } = useSettings();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState(import.meta.env.DEV ? 'admin@ledgersheet.in' : '');
  const [password, setPassword] = useState(import.meta.env.DEV ? 'Admin@123' : '');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const appName = siteSettings?.appName || 'LedgerSheet ERP';
  const appSubtitle = siteSettings?.appSubtitle || 'Tally Accounting • GST • Stock';
  const isDark =
    siteSettings?.colorMode === 'dark' ||
    (siteSettings?.colorMode === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const toggleThemeMode = () => {
    if (!siteSettings || !setSiteSettings) return;
    setSiteSettings({ ...siteSettings, colorMode: isDark ? 'light' : 'dark' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
      pushToast('Signed in successfully');
      navigate('/');
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (em, pw) => {
    setEmail(em);
    setPassword(pw);
  };

  return (
    <div
      className="min-h-dvh grid grid-cols-1 lg:grid-cols-12 relative overflow-hidden"
      style={{ backgroundColor: 'var(--color-surface-bg)', color: 'var(--color-text-main)' }}
    >
      {/* Left Animated Brand Showcase */}
      <div
        className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-10 xl:p-14 text-white relative overflow-hidden"
        style={{
          background: `linear-gradient(150deg, color-mix(in srgb, var(--color-sidebar-bg) 92%, #020617) 0%, var(--color-sidebar-bg) 58%, color-mix(in srgb, var(--color-primary) 28%, var(--color-sidebar-bg)) 100%)`,
        }}
      >
        {/* Clean Static Radial Glows & Subtle Dot Pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-12"
          style={{
            background:
              'radial-gradient(640px circle at 88% 12%, color-mix(in srgb, var(--color-primary) 34%, transparent), transparent 64%), radial-gradient(560px circle at 12% 88%, color-mix(in srgb, var(--color-accent) 24%, transparent), transparent 64%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.65) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        {/* Top Brand Row */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {siteSettings?.logoDataUrl ? (
              <img
                src={siteSettings.logoDataUrl}
                alt={appName}
                className="w-11 h-11 rounded-2xl object-contain bg-white/15 backdrop-blur-md p-1.5 border border-white/20 shadow-lg"
              />
            ) : (
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center font-extrabold text-lg shadow-lg border border-white/20"
                style={{ background: 'linear-gradient(135deg, var(--color-primary), var(--color-accent))' }}
              >
                {appName[0]}
              </div>
            )}
            <div>
              <p className="text-lg font-extrabold tracking-tight leading-tight">{appName}</p>
              <p className="text-xs text-white/75">{appSubtitle}</p>
            </div>
          </div>

          {publicBusiness?.companyName && (
            <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/10 border border-white/15 backdrop-blur-md">
              {publicBusiness.companyName}
            </span>
          )}
        </div>

        {/* Center Hero Content */}
        <div className="relative z-10 max-w-xl space-y-6 erp-loader-card">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-white/15 backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            All-in-One Business Operations Suite
          </span>
          <h1 className="text-4xl xl:text-5xl font-extrabold leading-[1.12] tracking-tight">
            Smart Billing,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-300 via-emerald-300 to-teal-200">
              Tally Ledgers
            </span>{' '}
            &amp; Spreadsheet Speed.
          </h1>
          <ul className="space-y-2.5 text-sm text-slate-200">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {/* Floating Feature Pills */}
          <div className="grid grid-cols-3 gap-3 pt-2">
            {QUICK_PILLS.map(({ icon: Icon, label, sub }) => (
              <div
                key={label}
                className="p-3.5 rounded-2xl bg-white/[0.08] border border-white/15 space-y-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/[0.12] hover:border-white/25"
                style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14)' }}
              >
                <div className="w-7 h-7 rounded-lg bg-emerald-400/15 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-emerald-300" />
                </div>
                <p className="text-xs font-bold leading-tight">{label}</p>
                <p className="text-[10.5px] text-white/70 leading-tight">{sub}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-white/60">
          Zero-trust RBAC • Server-side GST &amp; Double-Entry Integrity • Fully Dynamic Theme
        </p>
      </div>

      {/* Right Sign-In Panel */}
      <div
        className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-5 sm:p-8 relative overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(520px circle at 90% 10%, color-mix(in srgb, var(--color-primary) 10%, transparent), transparent 65%), radial-gradient(480px circle at 10% 92%, color-mix(in srgb, var(--color-accent) 9%, transparent), transparent 65%)',
        }}
      >
        <div
          className="erp-card erp-loader-card relative z-10 w-full max-w-md overflow-hidden"
          style={{
            borderRadius: 'calc(var(--radius-base) + 0.65rem)',
            boxShadow: '0 26px 65px -24px color-mix(in srgb, var(--color-primary) 22%, rgb(15 23 42 / 0.24))',
          }}
        >
          {/* Card Top Gradient Header Section */}
          <div
            className="relative px-6 sm:px-7 pt-6 pb-5 border-b"
            style={{
              borderColor: 'var(--color-border)',
              background:
                'linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 9%, var(--color-card-bg)), color-mix(in srgb, var(--color-accent) 5%, var(--color-card-bg)) 70%, var(--color-card-bg))',
            }}
          >
            <div
              aria-hidden="true"
              className="absolute top-0 inset-x-0 h-[3px]"
              style={{ background: 'linear-gradient(90deg, var(--color-primary), var(--color-accent))' }}
            />

            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                {siteSettings?.logoDataUrl ? (
                  <img
                    src={siteSettings.logoDataUrl}
                    alt={appName}
                    className="w-9 h-9 rounded-xl object-contain border p-1 shrink-0 bg-white/80 dark:bg-slate-900/60"
                    style={{ borderColor: 'var(--color-border)' }}
                  />
                ) : (
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-extrabold text-sm shrink-0 shadow-sm"
                    style={{ background: 'linear-gradient(135deg, var(--color-primary), var(--color-accent))' }}
                  >
                    {appName[0]}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-extrabold leading-tight truncate">{appName}</p>
                  <p className="text-[10.5px] truncate" style={{ color: 'var(--color-text-muted)' }}>
                    {publicBusiness?.companyName || appSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold border"
                  style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Online
                </span>
                {siteSettings && (
                  <button
                    type="button"
                    onClick={toggleThemeMode}
                    title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
                    aria-label={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
                    className="p-1.5 rounded-xl border hover:bg-slate-500/10 cursor-pointer transition-colors"
                    style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                  >
                    {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">Welcome back</h2>
              <p className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
                Sign in to access your accounting, GST &amp; inventory workspace
              </p>
            </div>
          </div>

          {/* Card Form Body */}
          <div className="p-6 sm:p-7 space-y-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-bold mb-1.5">
                  Email Address
                </label>
                <div className="relative group">
                  <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-45 group-focus-within:opacity-95 transition-opacity pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.in"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm border rounded-xl outline-none focus:ring-2 transition-all"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-surface-bg) 55%, var(--color-card-bg))',
                      borderColor: 'var(--color-border)',
                      '--tw-ring-color': 'var(--color-primary)',
                    }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-bold mb-1.5">
                  Password
                </label>
                <div className="relative group">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-45 group-focus-within:opacity-95 transition-opacity pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 text-sm border rounded-xl outline-none focus:ring-2 transition-all"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-surface-bg) 55%, var(--color-card-bg))',
                      borderColor: 'var(--color-border)',
                      '--tw-ring-color': 'var(--color-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer p-1"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2 rounded-xl"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Workspace</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {import.meta.env.DEV && (
              <div className="pt-4 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <p className="text-[11px] font-semibold flex items-center gap-1.5 mb-2.5" style={{ color: 'var(--color-text-muted)' }}>
                  <ShieldCheck className="w-3.5 h-3.5" /> Quick-fill RBAC Demo Accounts
                </p>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  {[
                    ['Super Admin', 'Full access', 'admin@ledgersheet.in', 'Admin@123'],
                    ['Accountant', 'GST & Ledgers', 'accounts@ledgersheet.in', 'Staff@123'],
                    ['Sales Staff', 'Billing & Pos', 'sales@ledgersheet.in', 'Staff@123'],
                  ].map(([lbl, sub, em, pw]) => {
                    const active = email === em;
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => quickFill(em, pw)}
                        className={`p-2 border rounded-xl text-left cursor-pointer transition-all ${
                          active ? 'ring-2 shadow-xs' : 'hover:bg-slate-500/10 opacity-85 hover:opacity-100'
                        }`}
                        style={{
                          borderColor: active ? 'var(--color-primary)' : 'var(--color-border)',
                          backgroundColor: active ? 'color-mix(in srgb, var(--color-primary) 10%, transparent)' : 'transparent',
                          '--tw-ring-color': 'var(--color-primary)',
                        }}
                      >
                        <div className="font-bold leading-tight truncate">{lbl}</div>
                        <div className="text-[9.5px] opacity-65 mt-0.5 truncate">{sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-2 border-t flex items-center justify-center text-[10.5px]" style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Role-Based Access Control
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
