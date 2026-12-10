import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  ChevronDown,
  ChevronUp,
  Play,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';

export function AgentsPage({ agents, onRefresh, onRunSwarm, runningSwarm, notify, onNavigate }) {
  const [runningId, setRunningId] = useState(null);
  const [expandedJson, setExpandedJson] = useState({});

  const handleRunSingle = async (agentId) => {
    setRunningId(agentId);
    try {
      await api.runAgent(agentId);
      notify(`Executed ${agentId} agent successfully.`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRunningId(null);
    }
  };

  const toggleJson = (id) => {
    setExpandedJson((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const pipelineOrder = ['weather', 'disaster', 'supply', 'vehicle', 'route', 'coordinator'];
  const orderedAgents = pipelineOrder
    .map((id) => agents.find((a) => a.id === id))
    .filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Swarm Orchestration Header */}
      <section className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-5 dark:bg-cyan-950/20">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-cyan-500" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Multi-Agent Emergency Logistics Swarm (6 Specialised Agents)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Each agent consumes structured intelligence from upstream agents and feeds the Master
              Coordinator to produce an explainable, human-approved relief distribution plan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRunSwarm}
              disabled={runningSwarm || Boolean(runningId)}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-60"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {runningSwarm ? 'RUNNING COMPLETE SWARM...' : 'RUN COMPLETE AI SWARM'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('operations')}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
            >
              View Generated Orders →
            </button>
          </div>
        </div>

        {/* Collaborative Flow Strip */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          {[
            '1. Weather Intel',
            '2. Disaster Intel',
            '3. Supply Mgmt',
            '4. Vehicle Fleet',
            '5. Route Opt',
            '6. Master Coordinator',
          ].map((step, idx, arr) => (
            <React.Fragment key={step}>
              <span className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-slate-700 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200">
                {step}
              </span>
              {idx < arr.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
              )}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* Agent Cards Grid */}
      <section aria-label="Specialised AI Agents" className="grid gap-5 lg:grid-cols-2">
        {orderedAgents.map((agent) => {
          const isRunning = runningId === agent.id || runningSwarm;
          const isExpanded = Boolean(expandedJson[agent.id]);

          return (
            <article
              key={agent.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-cyan-500/10 p-2 text-cyan-500">
                      <Bot className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {agent.name}
                      </h3>
                      <p className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400">
                        {agent.role}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={agent.status} size="xs" />
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {agent.purpose}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-navy-950/60">
                  <span>
                    Engine: <strong className="text-slate-900 dark:text-white">{agent.aiEngine}</strong>
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {agent.lastExecutedAt
                      ? `Last run: ${new Date(agent.lastExecutedAt).toLocaleTimeString()}`
                      : 'Not yet executed'}
                  </span>
                </div>

                {/* Input & Output Preview */}
                {agent.output && (
                  <div className="mt-3 space-y-2 text-xs">
                    {agent.inputSummary && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-navy-950/60">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Input Received
                        </span>
                        <p className="mt-1 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                          {JSON.stringify(agent.inputSummary)}
                        </p>
                      </div>
                    )}

                    {/* Concise Execution Result */}
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-navy-950/60">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        Execution Result
                      </span>
                      <p className="mt-1 text-slate-800 dark:text-slate-200">
                        {agent.output.advisorySummary ||
                          agent.output.intelligenceBrief ||
                          agent.output.reasoningSummary ||
                          (agent.id === 'supply' &&
                            `Allocated supplies across ${agent.output.allocations?.length || 0} zone(s); ${agent.output.shortages?.length || 0} shortage(s) flagged.`) ||
                          (agent.id === 'vehicle' &&
                            `Assigned ${agent.output.assignments?.length || 0} vehicle(s); ${agent.output.fleetSummary?.unavailableVehicles || 0} excluded.`) ||
                          (agent.id === 'route' &&
                            `Calculated ${agent.output.routesCount || 0} hazard-aware route(s) (${agent.output.isSimulated ? 'Simulated' : 'Live Maps'}).`)}
                      </p>
                    </div>

                    {/* Warnings */}
                    {agent.warnings?.length > 0 && (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Warnings ({agent.warnings.length})
                        </div>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-slate-700 dark:text-slate-300">
                          {agent.warnings.map((w, idx) => (
                            <li key={idx}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Expandable Structured JSON */}
                    <button
                      type="button"
                      onClick={() => toggleJson(agent.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" /> Hide Structured Output JSON
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" /> Inspect Structured Output JSON
                        </>
                      )}
                    </button>

                    {isExpanded && (
                      <pre className="max-h-56 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-cyan-200">
                        {JSON.stringify(agent.output, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 flex justify-end border-t border-slate-200 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleRunSingle(agent.id)}
                  disabled={isRunning}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
                >
                  <Play className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                  {runningId === agent.id ? 'Running...' : `Run ${agent.name.split(' ')[0]} Agent`}
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
