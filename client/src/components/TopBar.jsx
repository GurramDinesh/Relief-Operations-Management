import React from 'react';
import {
  DatabaseZap,
  Menu,
  Moon,
  Play,
  RefreshCw,
  Sun,
} from 'lucide-react';

export function TopBar({
  pageTitle,
  theme,
  onToggleTheme,
  onOpenMobile,
  mobileOpen = false,
  onLoadDemo,
  onRunSwarm,
  loadingDemo,
  runningSwarm,
  storageMode,
}) {
  return (
    <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur-md dark:border-slate-800/80 dark:bg-navy-950/90 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-expanded={mobileOpen}
          aria-controls="primary-sidebar"
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
            {pageTitle}
          </h1>
          <p className="hidden text-xs text-slate-500 dark:text-slate-400 sm:block">
            Intelligent Coordination. Faster Relief. Safer Deliveries.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-navy-850 dark:text-slate-300 xl:inline-flex"
          title="Current storage backend"
        >
          <DatabaseZap className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
          {storageMode === 'FIRESTORE_LIVE' ? 'Firestore Live' : 'Local Demo (Ephemeral)'}
        </span>

        <button
          type="button"
          onClick={onLoadDemo}
          disabled={loadingDemo || runningSwarm}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loadingDemo ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>LOAD DEMO SCENARIO</span>
        </button>

        <button
          type="button"
          onClick={onRunSwarm}
          disabled={runningSwarm || loadingDemo}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Play
            className={`h-3.5 w-3.5 ${runningSwarm ? 'animate-pulse' : ''}`}
            aria-hidden="true"
          />
          <span>{runningSwarm ? 'RUNNING SWARM...' : 'RUN AI SWARM'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-slate-700" />
          )}
        </button>
      </div>
    </header>
  );
}
