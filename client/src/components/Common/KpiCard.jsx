export default function KpiCard({ title, value, subtitle, icon: Icon, trendColor = 'text-emerald-600', tone = 'primary' }) {
  const toneColors = {
    primary: 'var(--color-primary)',
    accent: 'var(--color-accent)',
    amber: '#f59e0b',
    rose: '#ef4444',
    violet: '#8b5cf6',
  };
  const baseColor = toneColors[tone] || 'var(--color-primary)';

  return (
    <div className="erp-card erp-card-hover p-4 sm:p-5 relative overflow-hidden group">
      {/* Subtle Top Accent Bar */}
      <div
        aria-hidden="true"
        className="absolute top-0 inset-x-0 h-[3px]"
        style={{ background: `linear-gradient(90deg, ${baseColor}, color-mix(in srgb, ${baseColor} 20%, transparent) 78%, transparent)` }}
      />
      {/* Ambient Corner Tint */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 -right-8 w-28 h-28 rounded-full opacity-60 transition-opacity duration-200 group-hover:opacity-90"
        style={{ background: `radial-gradient(circle, color-mix(in srgb, ${baseColor} 14%, transparent), transparent 70%)` }}
      />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider truncate" style={{ color: 'var(--color-text-muted)' }}>
            {title}
          </p>
          <p className="text-xl sm:text-2xl font-extrabold mt-2 tabular-nums tracking-tight truncate">{value}</p>
          {subtitle && (
            <p className={`text-[11px] mt-1.5 font-semibold truncate ${trendColor}`}>{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border transition-transform duration-200 group-hover:scale-105"
            style={{
              backgroundColor: `color-mix(in srgb, ${baseColor} 13%, transparent)`,
              borderColor: `color-mix(in srgb, ${baseColor} 24%, transparent)`,
              color: baseColor,
            }}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
