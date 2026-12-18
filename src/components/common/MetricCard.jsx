export default function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'blue',
  badge,
}) {
  const accentMap = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    purple: 'bg-violet-50 text-violet-600 border-violet-100',
    navy: 'bg-slate-100 text-slate-800 border-slate-200',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
  };

  return (
    <div className="surface-card surface-card-hover rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="font-display mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${accentMap[accent] || accentMap.blue}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      {(subtitle || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">{subtitle}</span>
          {badge && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
