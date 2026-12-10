import React from 'react';
import { CloudRain, Droplets, Info, Wind, AlertTriangle } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';

export function WeatherPage({ weatherState }) {
  const zones = weatherState?.data || [];
  const advisorySummary = weatherState?.advisorySummary || '';
  const blockedCorridors = weatherState?.blockedCorridors || [];

  return (
    <div className="space-y-6">
      {/* Source Transparency Banner */}
      <section className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Weather Intelligence Telemetry
              </h2>
              <StatusBadge status={weatherState?.source || 'SIMULATED'} size="xs" />
            </div>
            <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
              {advisorySummary ||
                'Displayed meteorological data uses simulated Riverdale disaster scenario telemetry because no live weather API key is configured.'}
            </p>
          </div>
        </div>
        {weatherState?.overallWeatherRisk && (
          <div className="shrink-0 text-right">
            <span className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Composite Weather Risk
            </span>
            <div className="mt-1">
              <StatusBadge status={weatherState.overallWeatherRisk} />
            </div>
          </div>
        )}
      </section>

      {/* Operational Impact Explanation */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900/90">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
            Impact on Disaster Severity Assessment
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Weather Intelligence feeds rainfall intensity and flood risk directly to the Disaster
            Intelligence Agent. Zones experiencing <strong>Severe</strong> flood risk automatically
            escalate incident urgency and prioritize high-clearance flood-rated vehicles.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900/90">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
            Impact on Route Safety &amp; Transit Time
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Corridors flagged with Severe flood and Critical delivery risk
            {blockedCorridors.length > 0
              ? ` (${blockedCorridors.join(', ')})`
              : ''}{' '}
            are bypassed by the Route Optimization Agent, while heavy rain/wind applies travel-time
            slowdown multipliers to delivery ETAs.
          </p>
        </div>
      </section>

      {/* Location Weather Grid */}
      <section aria-label="Zone Weather Telemetry" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {zones.map((w) => (
          <article
            key={w.location}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {w.location}
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Source: {w.source || 'SIMULATED'}
                </p>
              </div>
              <StatusBadge status={w.floodRisk} size="xs" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-navy-950/60">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <CloudRain className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                  Rainfall
                </div>
                <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {w.rainfallMmHr}{' '}
                  <span className="text-xs font-normal text-slate-500">mm/hr</span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-navy-950/60">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Wind className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                  Wind
                </div>
                <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {w.windSpeedKmHr}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    km/h {w.windDirection}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400">
                <Droplets className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />
                Humidity: {w.humidityPct}% · {w.temperatureC}°C
              </span>
              <span className="flex items-center gap-1.5">
                <span className="text-slate-500">Delivery:</span>
                <StatusBadge status={w.deliveryRisk} size="xs" />
              </span>
            </div>

            <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-navy-950/80 dark:text-slate-300">
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500"
                aria-hidden="true"
              />
              <span>{w.alert}</span>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
