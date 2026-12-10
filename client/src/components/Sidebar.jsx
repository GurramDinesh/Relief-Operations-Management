import React, { useEffect } from 'react';
import {
  Activity,
  Bot,
  CloudRain,
  Compass,
  LayoutDashboard,
  Package,
  Settings,
  ShieldAlert,
  Truck,
  ClipboardCheck,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard },
  { id: 'disasters', label: 'Disaster Management', icon: ShieldAlert },
  { id: 'weather', label: 'Weather Intelligence', icon: CloudRain },
  { id: 'inventory', label: 'Relief Inventory', icon: Package },
  { id: 'vehicles', label: 'Vehicle Fleet', icon: Truck },
  { id: 'routes', label: 'Route Optimization', icon: Compass },
  { id: 'agents', label: 'AI Agent Control', icon: Bot },
  { id: 'operations', label: 'Relief Operations', icon: ClipboardCheck },
  { id: 'settings', label: 'Activity & Settings', icon: Settings },
];

export function Sidebar({
  activePage,
  onSelectPage,
  badges = {},
  mobileOpen,
  onCloseMobile,
}) {
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        id="primary-sidebar"
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-slate-800/80 dark:bg-navy-950 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-500 ring-1 ring-cyan-500/30">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-wider text-slate-900 dark:text-white">
                RESCUENET AI
              </div>
              <div className="text-[10px] font-medium uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
                Logistics Swarm
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            const badgeCount = badges[item.id];

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectPage(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-700 ring-1 ring-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {badgeCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      item.id === 'disasters'
                        ? 'bg-red-500/20 text-red-600 dark:text-red-300'
                        : 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800/80">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-navy-900/80">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>6-Agent Swarm</span>
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Ready
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Intelligent Coordination. Faster Relief. Safer Deliveries.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
