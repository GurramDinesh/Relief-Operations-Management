import React, { useState } from 'react';
import { AlertTriangle, Compass, Navigation, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { RouteNetworkMap } from '../components/RouteNetworkMap';
import { StatusBadge } from '../components/StatusBadge';

export function RoutesPage({ network, weatherState, notify }) {
  const nodes = network?.nodes || [];
  const edges = network?.edges || [];
  const weather = weatherState?.data || [];

  const [origin, setOrigin] = useState('Metro Central Depot');
  const [destination, setDestination] = useState('Riverdale Downtown');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleOptimize = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.optimizeRoute({ origin, destination });
      setResult(res.data);
      notify(`Computed safest corridor from ${origin} to ${destination}.`, 'info');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const recommendedPath = result?.recommendedRoute?.pathNodes || [];
  const blockedAlt = result?.alternativeRoutes?.find((r) => r.routeRisk === 'Critical');
  const blockedPath = blockedAlt?.pathNodes || [];

  return (
    <div className="space-y-6">
      {/* Route Query Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Weather-Aware Route Optimization
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Evaluates distance, flood closures, and weather slowdown multipliers across Riverdale.
            </p>
          </div>
          <StatusBadge status={result?.isSimulated === false ? 'LIVE' : 'SIMULATED'} />
        </div>

        <form onSubmit={handleOptimize} className="grid gap-3 md:grid-cols-3">
          <div>
            <label
              htmlFor="route-origin"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Origin Staging Depot
            </label>
            <select
              id="route-origin"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="route-dest"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Affected Destination
            </label>
            <select
              id="route-dest"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-50"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              {loading ? 'Calculating...' : 'Optimize Safe Route'}
            </button>
          </div>
        </form>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Visual Graph */}
        <div className="xl:col-span-2">
          <RouteNetworkMap
            nodes={nodes}
            edges={edges}
            recommendedPath={recommendedPath}
            blockedPath={blockedPath}
            weather={weather}
          />
        </div>

        {/* Route Details */}
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Recommended Corridor Analysis
          </h3>

          {!result ? (
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Select an origin and destination above and click{' '}
              <strong>Optimize Safe Route</strong> to compute flood-aware routing and inspect
              hazard detours.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-700 dark:text-cyan-300">
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                    Primary Safe Route
                  </span>
                  <StatusBadge status={result.recommendedRoute.routeRisk} size="xs" />
                </div>
                <p className="mt-2 font-medium text-slate-900 dark:text-white">
                  {result.recommendedRoute.pathNodes.join(' → ')}
                </p>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                  Roads: {result.recommendedRoute.roadNames?.join(' → ')}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-cyan-500/20 pt-2">
                  <div>
                    <span className="text-slate-500">Est. Distance</span>
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {result.recommendedRoute.distanceKm} km
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">Est. Time</span>
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      ~{result.recommendedRoute.estimatedMinutes} min
                    </div>
                  </div>
                </div>
              </div>

              {result.recommendedRoute.hazards?.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Weather Hazards Along Corridor
                  </div>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-300">
                    {result.recommendedRoute.hazards.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.alternativeRoutes?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-slate-700 dark:text-slate-200">
                    Avoided / Alternative Routes
                  </h4>
                  {result.alternativeRoutes.map((alt, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-red-500/30 bg-red-500/10 p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-red-600 dark:text-red-300">
                          {alt.label || 'Alternative'}
                        </span>
                        <StatusBadge status={alt.routeRisk} size="xs" />
                      </div>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">
                        {alt.pathNodes?.join(' → ')} ({alt.distanceKm} km)
                      </p>
                      {alt.hazards?.length > 0 && (
                        <p className="mt-1 text-[11px] text-red-600 dark:text-red-300">
                          {alt.hazards[0]}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-400">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span>{result.safetyDisclaimer}</span>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
