import { useEffect, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';

const STATUS_STEPS = [
  'Flipping tax invoices & ledgers...',
  'Loading GST & inventory engine...',
  'Preparing dynamic workspace...',
];

function FlippingLedgerBook() {
  const sheets = [
    {
      tag: 'INV',
      accent: 'var(--color-primary)',
      delay: '0s',
      badge: '₹',
    },
    {
      tag: 'TAX',
      accent: 'var(--color-accent)',
      delay: '0.68s',
      badge: '%',
    },
    {
      tag: 'GST',
      accent: '#f59e0b',
      delay: '1.36s',
      badge: '3B',
    },
  ];

  return (
    <div className="erp-flip-stage relative w-28 h-24 mx-auto flex items-center justify-center select-none" aria-hidden="true">
      {/* Left Binder Spine */}
      <div
        className="absolute left-6 top-1.5 bottom-1.5 w-1.5 rounded-l-md z-30"
        style={{ background: 'linear-gradient(180deg, var(--color-primary), var(--color-accent))' }}
      />

      {/* Base Stationary Ledger Sheet */}
      <div
        className="absolute left-7 right-3 top-1.5 bottom-1.5 rounded-r-lg border p-2 flex flex-col justify-between shadow-sm"
        style={{
          backgroundColor: 'var(--color-surface-bg)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="h-1.5 w-8 rounded-full opacity-40" style={{ backgroundColor: 'var(--color-primary)' }} />
          <span className="text-[7px] font-extrabold opacity-55">LEDGER</span>
        </div>
        <div className="space-y-1">
          <div className="h-1 w-full rounded bg-slate-400/25" />
          <div className="h-1 w-4/5 rounded bg-slate-400/25" />
          <div className="h-1 w-3/5 rounded bg-slate-400/25" />
        </div>
        <div className="flex justify-end">
          <span className="h-2 w-6 rounded-sm opacity-45" style={{ backgroundColor: 'var(--color-accent)' }} />
        </div>
      </div>

      {/* Animated Flipping Invoice / Tax Sheets */}
      {sheets.map((s) => (
        <div
          key={s.tag}
          className="erp-flip-page absolute left-7 right-3 top-1.5 bottom-1.5 rounded-r-lg border p-2 flex flex-col justify-between z-20"
          style={{
            animationDelay: s.delay,
            backgroundColor: 'var(--color-card-bg)',
            borderColor: 'color-mix(in srgb, var(--color-border) 85%, var(--color-primary))',
          }}
        >
          <div className="flex items-center justify-between border-b pb-1" style={{ borderColor: 'var(--color-border)' }}>
            <span
              className="px-1 py-0.2 rounded text-[7px] font-extrabold text-white tracking-wider"
              style={{ backgroundColor: s.accent }}
            >
              {s.tag}
            </span>
            <span
              className="text-[8px] font-black"
              style={{ color: s.accent }}
            >
              {s.badge}
            </span>
          </div>

          <div className="space-y-1">
            <div className="h-1 w-full rounded bg-slate-400/30" />
            <div className="h-1 w-5/6 rounded bg-slate-400/25" />
            <div className="h-1 w-2/3 rounded bg-slate-400/25" />
          </div>

          <div className="flex items-center justify-between pt-1 border-t" style={{ borderColor: 'var(--color-border)' }}>
            <span className="h-1 w-5 rounded bg-slate-400/30" />
            <span className="h-1.5 w-7 rounded-full" style={{ backgroundColor: s.accent }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageLoader({ layout = 'default', label = 'Loading...' }) {
  if (layout === 'dashboard') {
    return (
      <div className="space-y-5 erp-loader-card" role="status" aria-live="polite" aria-label={label}>
        <div className="erp-card p-5 space-y-3">
          <div className="h-4 w-36 rounded-full erp-skeleton" />
          <div className="h-6 w-64 rounded-md erp-skeleton" />
          <div className="h-3 w-80 max-w-full rounded-md erp-skeleton" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="erp-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-3 w-24 rounded erp-skeleton" />
                <div className="h-8 w-8 rounded-lg erp-skeleton" />
              </div>
              <div className="h-7 w-32 rounded erp-skeleton" />
              <div className="h-3 w-20 rounded erp-skeleton" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 erp-card p-5 h-72 flex flex-col justify-between">
            <div className="h-4 w-44 rounded erp-skeleton" />
            <div className="h-52 w-full rounded-lg erp-skeleton" />
          </div>
          <div className="lg:col-span-4 erp-card p-5 h-72 flex flex-col justify-between">
            <div className="h-4 w-36 rounded erp-skeleton" />
            <div className="h-52 w-full rounded-lg erp-skeleton" />
          </div>
        </div>
      </div>
    );
  }

  if (layout === 'studio') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:h-[calc(100dvh-8.5rem)] erp-loader-card" role="status" aria-live="polite" aria-label={label}>
        <div className="lg:col-span-5 erp-card p-4 space-y-3">
          <div className="flex gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-7 w-20 rounded-md erp-skeleton" />
            ))}
          </div>
          <div className="h-10 w-full rounded-md erp-skeleton" />
          <div className="h-24 w-full rounded-lg erp-skeleton" />
          <div className="h-24 w-full rounded-lg erp-skeleton" />
        </div>
        <div className="lg:col-span-7 erp-card p-6 flex items-center justify-center">
          <div className="w-full max-w-md aspect-[210/297] rounded-md erp-skeleton" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-5xl erp-loader-card" role="status" aria-live="polite" aria-label={label}>
      <div className="erp-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="h-5 w-48 rounded erp-skeleton" />
            <div className="h-3 w-72 max-w-full rounded erp-skeleton" />
          </div>
          <div className="h-8 w-28 rounded-lg erp-skeleton" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-11 rounded-md erp-skeleton" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LoadingScreen({
  label = 'Initializing ERP workspace...',
  sublabel = '',
  fullScreen = true,
}) {
  const settingsCtx = useSettings();
  const siteSettings = settingsCtx?.siteSettings;
  const appName = siteSettings?.appName || 'LedgerSheet ERP';
  const appSubtitle = siteSettings?.appSubtitle || 'Tally-Grade GST & Inventory Suite';
  const logoUrl = siteSettings?.logoDataUrl || '';

  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setStepIdx((i) => (i + 1) % STATUS_STEPS.length);
    }, 1600);
    return () => clearInterval(id);
  }, []);

  const activeSublabel = sublabel || STATUS_STEPS[stepIdx];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        fullScreen ? 'min-h-dvh' : 'min-h-[62dvh]'
      } relative flex items-center justify-center p-6 overflow-hidden`}
      style={{ backgroundColor: 'var(--color-surface-bg)', color: 'var(--color-text-main)' }}
    >
      {/* Smooth Animated Aurora Radial Layers */}
      <div
        aria-hidden="true"
        className="erp-orb-a pointer-events-none absolute -inset-12"
        style={{
          background:
            'radial-gradient(620px circle at 18% 18%, color-mix(in srgb, var(--color-primary) 16%, transparent), transparent 65%)',
        }}
      />
      <div
        aria-hidden="true"
        className="erp-orb-b pointer-events-none absolute -inset-12"
        style={{
          background:
            'radial-gradient(620px circle at 84% 84%, color-mix(in srgb, var(--color-accent) 14%, transparent), transparent 65%)',
        }}
      />

      {/* Subtle Architectural Grid Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />

      {/* Elevated Loader Card */}
      <div
        className="erp-loader-card relative z-10 w-full max-w-sm p-7 border text-center space-y-5 shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--color-card-bg)',
          borderColor: 'color-mix(in srgb, var(--color-primary) 20%, var(--color-border))',
          borderRadius: 'calc(var(--radius-base) + 0.5rem)',
          boxShadow: '0 24px 60px -20px color-mix(in srgb, var(--color-primary) 22%, rgb(2 6 23 / 0.22))',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute top-0 inset-x-0 h-[3px]"
          style={{ background: 'linear-gradient(90deg, var(--color-primary), var(--color-accent))' }}
        />

        {/* Brand Header Pill */}
        <div className="flex items-center justify-center gap-2.5">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center overflow-hidden shadow-xs border shrink-0"
            style={{
              background: logoUrl
                ? 'var(--color-card-bg)'
                : 'linear-gradient(135deg, var(--color-primary), var(--color-accent))',
              borderColor: 'var(--color-border)',
            }}
          >
            {logoUrl ? (
              <img src={logoUrl} alt={appName} className="w-full h-full object-contain p-1" />
            ) : (
              <FileSpreadsheet className="w-4 h-4 text-white" />
            )}
          </div>
          <div className="text-left min-w-0">
            <h1 className="text-sm font-extrabold tracking-tight leading-tight truncate">{appName}</h1>
            <p className="text-[10.5px] truncate" style={{ color: 'var(--color-text-muted)' }}>
              {appSubtitle}
            </p>
          </div>
        </div>

        {/* 3D Flipping Invoice & Tax Pages */}
        <FlippingLedgerBook />

        {/* Progress Track & Status */}
        <div className="space-y-2.5">
          <div
            className="h-1.5 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'color-mix(in srgb, var(--color-border) 75%, transparent)' }}
          >
            <div
              className="h-full w-2/5 rounded-full erp-progress-bar"
              style={{
                background: 'linear-gradient(90deg, var(--color-primary), var(--color-accent))',
              }}
            />
          </div>

          <div className="space-y-0.5 min-h-[2.25rem]">
            <p className="text-xs font-semibold">{label}</p>
            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
              {activeSublabel}
            </p>
          </div>
        </div>

        {/* Micro Status Pills */}
        <div className="flex items-center justify-center gap-2 pt-0.5 text-[10px] font-medium" style={{ color: 'var(--color-text-muted)' }}>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border" style={{ borderColor: 'var(--color-border)' }}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Invoice &amp; GST
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border" style={{ borderColor: 'var(--color-border)' }}>
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: 'var(--color-primary)' }} />
            Secure Sync
          </span>
        </div>
      </div>
    </div>
  );
}
