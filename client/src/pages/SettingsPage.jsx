import React from 'react';
import { Cloud, KeyRound, Moon, Server, Sun } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';

export function SettingsPage({ systemStatus, theme, onToggleTheme }) {
  const integrations = systemStatus?.integrations || {};
  const activityLogs = systemStatus?.activityLogs || [];
  const agentRuns = systemStatus?.agentRuns || [];

  return (
    <div className="space-y-6">
      {/* Integration & Google Services Status */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-cyan-500" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Google Services &amp; Data Source Status
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            Storage:{' '}
            {systemStatus?.storageMode === 'FIRESTORE_LIVE'
              ? 'FIRESTORE_LIVE (Persistent)'
              : 'LOCAL_DEMO (Ephemeral / In-Memory)'}{' '}
            · Runtime: {systemStatus?.runtime || 'node-server'} · Node{' '}
            {systemStatus?.nodeVersion || 'v20+'}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Object.entries(integrations).map(([key, info]) => (
            <div
              key={key}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-navy-950/60"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {info.name}
                </h3>
                <StatusBadge
                  status={
                    info.mode === 'LIVE' || info.mode === 'DEPLOYED' ? 'LIVE' : 'SIMULATED'
                  }
                  size="xs"
                />
              </div>
              <p className="mt-1 font-mono text-[11px] text-cyan-600 dark:text-cyan-400">
                Mode: {info.mode}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {info.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Theme & Environment Configuration Guide */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
          <div className="mb-3 flex items-center gap-2">
            <Server className="h-4 w-4 text-cyan-500" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Appearance &amp; Operations Console Theme
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Default dark navy command center mode reduces eye strain in low-light EOC rooms.
            Switch to light mode for bright daylight briefings.
          </p>
          <button
            type="button"
            onClick={onToggleTheme}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-100 dark:hover:bg-navy-700"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" /> Switch to Light Theme
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-slate-700" /> Switch to Dark Navy Theme
              </>
            )}
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
          <div className="mb-3 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-cyan-500" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Environment Variable Configuration (Backend Only)
            </h2>
          </div>
          <p className="mb-3 text-xs text-slate-600 dark:text-slate-300">
            Secrets are strictly read on the Node.js backend from environment variables and never
            exposed to the browser.
          </p>
          <ul className="space-y-1.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
            <li>
              <strong>GEMINI_API_KEY</strong> — Enables live Gemini AI agent reasoning
            </li>
            <li>
              <strong>FIRESTORE_PROJECT_ID</strong> — Enables Google Cloud Firestore persistence
            </li>
            <li>
              <strong>GOOGLE_MAPS_API_KEY</strong> — Enables live Google Maps Directions API
            </li>
            <li>
              <strong>PORT</strong> — HTTP listening port (Cloud Run injects 8080)
            </li>
          </ul>
        </div>
      </section>

      {/* Logs */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Agent Execution Logs ({agentRuns.length})
          </h2>
          {agentRuns.length === 0 ? (
            <p className="text-xs text-slate-500">No agents executed in this session yet.</p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {agentRuns.map((run) => (
                <div
                  key={run.agentId}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-navy-950/60"
                >
                  <div className="flex items-center justify-between">
                    <strong className="capitalize text-slate-900 dark:text-white">
                      {run.agentId} Agent
                    </strong>
                    <span className="text-[11px] text-slate-500">
                      {new Date(run.lastExecutedAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-cyan-600 dark:text-cyan-400">
                    {run.aiEngine} · {run.warnings?.length || 0} warning(s)
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-navy-900/90">
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            System Activity Audit Log ({activityLogs.length})
          </h2>
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {activityLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-navy-950/60"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                    [{log.category}] {log.actor}
                  </span>
                  <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                </div>
                <p className="mt-0.5 text-slate-700 dark:text-slate-200">{log.message}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
