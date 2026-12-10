import React from 'react';
import {
  AlertOctagon,
  Bot,
  CheckCircle2,
  ClipboardList,
  CloudLightning,
  Package,
  ShieldAlert,
  Truck,
  ArrowRight,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import {
  FleetOverviewChart,
  InventoryOverviewChart,
  SeverityBarChart,
} from '../components/Charts';

const CARD_BASE =
  'rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90';

export function DashboardPage({ stats, onNavigate, onRunSwarm, runningSwarm }) {
  if (!stats) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Loading command center telemetry...
      </div>
    );
  }

  const {
    kpis,
    charts,
    weatherSummary,
    recentIncidents,
    recentActivity,
    agentsOverview,
    integrations,
  } = stats;

  const kpiCards = [
    {
      label: 'Active Disasters',
      value: kpis.totalActiveDisasters,
      sub: `${kpis.criticalIncidents} critical incident(s)`,
      icon: ShieldAlert,
      accent: 'text-red-500 bg-red-500/10',
      page: 'disasters',
    },
    {
      label: 'Available Supplies',
      value: kpis.availableSupplyUnits.toLocaleString(),
      sub: `${kpis.lowStockCount} low-stock alert(s) · ${kpis.reservedSupplyUnits} reserved`,
      icon: Package,
      accent: 'text-emerald-500 bg-emerald-500/10',
      page: 'inventory',
    },
    {
      label: 'Available Vehicles',
      value: `${kpis.availableVehicles} / ${kpis.totalVehicles}`,
      sub: 'Ready for flood & cargo dispatch',
      icon: Truck,
      accent: 'text-cyan-500 bg-cyan-500/10',
      page: 'vehicles',
    },
    {
      label: 'Active Relief Orders',
      value: kpis.activeReliefOrders,
      sub: `${kpis.deliveriesCompleted} delivery completed`,
      icon: ClipboardList,
      accent: 'text-amber-500 bg-amber-500/10',
      page: 'operations',
    },
    {
      label: 'Weather Alerts',
      value: kpis.weatherAlertsCount,
      sub: weatherSummary?.isSimulated ? 'Simulated Telemetry Feed' : 'Live Weather Feed',
      icon: CloudLightning,
      accent: 'text-orange-500 bg-orange-500/10',
      page: 'weather',
    },
    {
      label: 'Deliveries Completed',
      value: kpis.deliveriesCompleted,
      sub: `${kpis.distributedSupplyUnits.toLocaleString()} units distributed`,
      icon: CheckCircle2,
      accent: 'text-emerald-500 bg-emerald-500/10',
      page: 'operations',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Workflow Banner */}
      <section
        aria-label="Emergency Operations Workflow"
        className="flex flex-col justify-between gap-4 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4 dark:bg-cyan-950/20 lg:flex-row lg:items-center"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
              Autonomous Emergency Coordination Pipeline
            </span>
            <StatusBadge
              status={integrations?.gemini?.configured ? 'LIVE' : 'SIMULATED'}
              size="xs"
            />
            {stats.isEphemeral !== false && (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                Ephemeral Local Demo (In-Memory)
              </span>
            )}
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Report disasters, execute the 6-agent AI swarm to synthesize supply, vehicle, and
            weather-safe route plans, then approve relief orders for tracked dispatch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRunSwarm}
            disabled={runningSwarm}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-60"
          >
            <Bot className="h-4 w-4" aria-hidden="true" />
            {runningSwarm ? 'Executing Swarm...' : 'Run 6-Agent Swarm'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('operations')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
          >
            <span>Review Relief Plans</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* KPI Grid */}
      <section aria-label="Key Performance Metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.page)}
              className={`${CARD_BASE} text-left transition hover:border-cyan-500/40`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {card.label}
                  </p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {card.value}
                  </p>
                </div>
                <div className={`rounded-lg p-2.5 ${card.accent}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">{card.sub}</p>
            </button>
          );
        })}
      </section>

      {/* Charts Row */}
      <section aria-label="Operational Analytics" className="grid gap-6 lg:grid-cols-3">
        <div className={CARD_BASE}>
          <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Disaster Priority Breakdown
          </h2>
          <SeverityBarChart breakdown={charts.severityBreakdown} />
        </div>

        <div className={CARD_BASE}>
          <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Relief Inventory Allocation
          </h2>
          <InventoryOverviewChart items={charts.inventoryOverview} />
        </div>

        <div className={CARD_BASE}>
          <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Vehicle Fleet Status
          </h2>
          <FleetOverviewChart fleet={charts.fleetOverview} />
        </div>
      </section>

      {/* Middle Row: Agents + Weather Alerts */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className={CARD_BASE}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Multi-Agent Swarm Status
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('agents')}
              className="text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
            >
              Open Agent Control →
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {agentsOverview.map((ag) => (
              <div
                key={ag.agentId}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-navy-950/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold capitalize text-slate-800 dark:text-slate-100">
                    {ag.agentId === 'coordinator' ? 'Master Coordinator' : `${ag.agentId} Agent`}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {ag.aiEngine}
                  </p>
                </div>
                <StatusBadge status={ag.status} size="xs" />
              </div>
            ))}
          </div>
        </div>

        <div className={CARD_BASE}>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Severe Weather &amp; Flood Alerts
              </h2>
              <StatusBadge status={weatherSummary?.source || 'SIMULATED'} size="xs" />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('weather')}
              className="text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
            >
              Weather Details →
            </button>
          </div>

          <div className="space-y-2.5">
            {weatherSummary.alerts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No severe weather alerts active.
              </p>
            ) : (
              weatherSummary.alerts.map((w) => (
                <div
                  key={w.location}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-navy-950/60"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {w.location}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {w.alert} ({w.rainfallMmHr} mm/hr · {w.windSpeedKmHr} km/h)
                    </p>
                  </div>
                  <StatusBadge status={w.floodRisk} size="xs" />
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Bottom Row: Recent Incidents & Activity Logs */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className={CARD_BASE}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Disaster Reports
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('disasters')}
              className="text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
            >
              Manage Incidents →
            </button>
          </div>
          <div className="space-y-2.5">
            {recentIncidents.map((inc) => (
              <div
                key={inc.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <AlertOctagon className="h-3.5 w-3.5 shrink-0 text-red-500" aria-hidden="true" />
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {inc.title}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {inc.affectedArea} · {inc.disasterType} ·{' '}
                    {inc.estimatedAffectedPopulation.toLocaleString()} affected
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <StatusBadge status={inc.severity} size="xs" />
                  <StatusBadge status={inc.status} size="xs" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={CARD_BASE}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Emergency Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
            >
              Full Audit Log →
            </button>
          </div>
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {recentActivity.map((log) => (
              <div
                key={log.id}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-navy-950/60"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                    [{log.category}] {log.actor}
                  </span>
                  <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                </div>
                <p className="mt-1 text-slate-700 dark:text-slate-200">{log.message}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
