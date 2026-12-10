import React, { memo } from 'react';

export const SeverityBarChart = memo(function SeverityBarChart({ breakdown = {} }) {
  const entries = [
    { label: 'Critical', count: breakdown.Critical || 0, color: 'bg-red-500' },
    { label: 'High', count: breakdown.High || 0, color: 'bg-amber-500' },
    { label: 'Medium', count: breakdown.Medium || 0, color: 'bg-yellow-500' },
    { label: 'Low', count: breakdown.Low || 0, color: 'bg-emerald-500' },
  ];
  const max = Math.max(1, ...entries.map((e) => e.count));

  return (
    <div className="space-y-3" role="region" aria-label="Disaster Severity Breakdown">
      {entries.map((item) => {
        const pct = Math.round((item.count / max) * 100);
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {item.label}
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {item.count}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-500 ${item.color}`}
                style={{ width: `${item.count === 0 ? 0 : Math.max(8, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
});

export const InventoryOverviewChart = memo(function InventoryOverviewChart({ items = [] }) {
  if (items.length === 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        No inventory data available.
      </p>
    );
  }

  const maxTotal = Math.max(
    1,
    ...items.map((i) => i.available + i.reserved + i.distributed)
  );

  return (
    <div className="space-y-3" role="region" aria-label="Relief Inventory Overview">
      {items.map((item) => {
        const availPct = Math.round((item.available / maxTotal) * 100);
        const resPct = Math.round((item.reserved / maxTotal) * 100);
        const distPct = Math.round((item.distributed / maxTotal) * 100);
        const isLow = item.available <= item.minThreshold;

        return (
          <div key={item.id} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                {item.name}
              </span>
              <span className="shrink-0 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                <strong className={isLow ? 'text-amber-500' : 'text-emerald-500'}>
                  {item.available}
                </strong>{' '}
                avail · {item.reserved} rsv · {item.distributed} dist
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="bg-emerald-500 transition-all duration-500"
                style={{ width: `${availPct}%` }}
                title={`Available: ${item.available}`}
              />
              <div
                className="bg-amber-400 transition-all duration-500"
                style={{ width: `${resPct}%` }}
                title={`Reserved: ${item.reserved}`}
              />
              <div
                className="bg-cyan-500 transition-all duration-500"
                style={{ width: `${distPct}%` }}
                title={`Distributed: ${item.distributed}`}
              />
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Reserved
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-cyan-500" /> Distributed
        </span>
      </div>
    </div>
  );
});

export const FleetOverviewChart = memo(function FleetOverviewChart({ fleet = {} }) {
  const segments = [
    { label: 'Available', count: fleet.Available || 0, color: '#10b981' },
    { label: 'Assigned', count: fleet.Assigned || 0, color: '#3b82f6' },
    { label: 'In Transit', count: fleet['In Transit'] || 0, color: '#06b6d4' },
    { label: 'Unavailable', count: fleet.Unavailable || 0, color: '#ef4444' },
  ];
  const total = segments.reduce((s, x) => s + x.count, 0);

  let cumulative = 0;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-28 w-28 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            className="text-slate-200 dark:text-slate-800"
          />
          {total > 0 &&
            segments.map((seg) => {
              if (seg.count === 0) return null;
              const dash = (seg.count / total) * circumference;
              const offset = -(cumulative / total) * circumference;
              cumulative += seg.count;
              return (
                <circle
                  key={seg.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="12"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={offset}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold text-slate-900 dark:text-white">{total}</span>
          <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Vehicles
          </span>
        </div>
      </div>

      <div className="grid w-full grid-cols-2 gap-2.5 text-xs">
        {segments.map((seg) => (
          <div
            key={seg.label}
            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-navy-900"
          >
            <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              {seg.label}
            </span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              {seg.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
});
