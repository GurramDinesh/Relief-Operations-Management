import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { api } from './services/api';
import { NAV_ITEMS, Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardPage } from './pages/DashboardPage';

const DisastersPage = lazy(() =>
  import('./pages/DisastersPage').then((m) => ({ default: m.DisastersPage }))
);
const WeatherPage = lazy(() =>
  import('./pages/WeatherPage').then((m) => ({ default: m.WeatherPage }))
);
const InventoryPage = lazy(() =>
  import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const VehiclesPage = lazy(() =>
  import('./pages/VehiclesPage').then((m) => ({ default: m.VehiclesPage }))
);
const RoutesPage = lazy(() =>
  import('./pages/RoutesPage').then((m) => ({ default: m.RoutesPage }))
);
const AgentsPage = lazy(() =>
  import('./pages/AgentsPage').then((m) => ({ default: m.AgentsPage }))
);
const OperationsPage = lazy(() =>
  import('./pages/OperationsPage').then((m) => ({ default: m.OperationsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function PageLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-48 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-300"
    >
      Loading operational view...
    </div>
  );
}

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [theme, setTheme] = useState('dark');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [stats, setStats] = useState(null);
  const [disasters, setDisasters] = useState([]);
  const [weatherState, setWeatherState] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [network, setNetwork] = useState(null);
  const [agents, setAgents] = useState([]);
  const [ordersData, setOrdersData] = useState({ data: [], plans: [] });
  const [systemStatus, setSystemStatus] = useState(null);

  const [loadingDemo, setLoadingDemo] = useState(false);
  const [runningSwarm, setRunningSwarm] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'info') => {
    setToast({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const networkLoadedRef = useRef(false);

  const refreshSlices = useCallback(
    async (keys) => {
      try {
        const fetchers = {
          stats: () => api.getDashboardStats().then((r) => setStats(r.data)),
          disasters: () => api.getDisasters().then((r) => setDisasters(r.data)),
          weather: () => api.getWeather().then((r) => setWeatherState(r)),
          inventory: () => api.getInventory().then((r) => setInventory(r.data)),
          vehicles: () => api.getVehicles().then((r) => setVehicles(r.data)),
          network: () =>
            api.getRouteNetwork().then((r) => {
              setNetwork(r.data);
              networkLoadedRef.current = true;
            }),
          agents: () => api.getAgents().then((r) => setAgents(r.data)),
          reliefOrders: () =>
            api
              .getReliefOrders()
              .then((r) => setOrdersData({ data: r.data, plans: r.plans || [] })),
          systemStatus: () => api.getSystemStatus().then((r) => setSystemStatus(r.data)),
        };

        const results = await Promise.allSettled(
          keys.filter((k) => fetchers[k]).map((k) => fetchers[k]())
        );

        const firstFailed = results.find((r) => r.status === 'rejected');
        if (firstFailed) {
          notify(`Partial sync issue: ${firstFailed.reason?.message || 'Refresh failed'}`, 'error');
        }
      } catch (err) {
        notify(`Failed to sync operations data: ${err.message}`, 'error');
      }
    },
    [notify]
  );

  const refreshAll = useCallback(async () => {
    const keys = [
      'stats',
      'disasters',
      'weather',
      'inventory',
      'vehicles',
      'agents',
      'reliefOrders',
      'systemStatus',
    ];
    if (!networkLoadedRef.current) {
      keys.push('network');
    }
    await refreshSlices(keys);
  }, [refreshSlices]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const refreshDisasters = useCallback(
    () => refreshSlices(['stats', 'disasters', 'systemStatus']),
    [refreshSlices]
  );
  const refreshInventory = useCallback(
    () => refreshSlices(['stats', 'inventory', 'systemStatus']),
    [refreshSlices]
  );
  const refreshVehicles = useCallback(
    () => refreshSlices(['stats', 'vehicles', 'systemStatus']),
    [refreshSlices]
  );
  const refreshAgents = useCallback(
    () => refreshSlices(['stats', 'agents', 'disasters', 'reliefOrders', 'systemStatus']),
    [refreshSlices]
  );
  const refreshOperations = useCallback(
    () =>
      refreshSlices([
        'stats',
        'reliefOrders',
        'inventory',
        'vehicles',
        'disasters',
        'systemStatus',
      ]),
    [refreshSlices]
  );

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      await api.loadDemoScenario();
      await refreshAll();
      notify('Riverdale Flood Emergency demo scenario loaded.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleRunSwarm = async () => {
    setRunningSwarm(true);
    try {
      const res = await api.runAllAgents();
      await refreshAll();
      const ordersCount = res.data?.plan?.orderIds?.length || 0;
      notify(
        `6-Agent Swarm completed! Generated ${ordersCount} relief order(s) ready for approval.`,
        'success'
      );
      if (activePage === 'dashboard' || activePage === 'disasters') {
        setActivePage('operations');
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRunningSwarm(false);
    }
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0];
  const pendingOrdersCount = ordersData.data.filter((o) => o.status === 'Pending').length;
  const activeDisastersCount = disasters.filter((d) => d.status !== 'Resolved').length;

  const badges = {
    disasters: activeDisastersCount,
    operations: pendingOrdersCount,
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-cyan-600 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        badges={badges}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          pageTitle={currentNav.label}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onOpenMobile={() => setMobileOpen(true)}
          mobileOpen={mobileOpen}
          onLoadDemo={handleLoadDemo}
          onRunSwarm={handleRunSwarm}
          loadingDemo={loadingDemo}
          runningSwarm={runningSwarm}
          storageMode={stats?.storageMode}
        />

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 focus:outline-none sm:p-6">
          <Suspense fallback={<PageLoadingFallback />}>
            {activePage === 'dashboard' && (
              <DashboardPage
                stats={stats}
                onNavigate={setActivePage}
                onRunSwarm={handleRunSwarm}
                runningSwarm={runningSwarm}
              />
            )}
            {activePage === 'disasters' && (
              <DisastersPage
                disasters={disasters}
                onRefresh={refreshDisasters}
                notify={notify}
              />
            )}
            {activePage === 'weather' && <WeatherPage weatherState={weatherState} />}
            {activePage === 'inventory' && (
              <InventoryPage
                inventory={inventory}
                onRefresh={refreshInventory}
                notify={notify}
              />
            )}
            {activePage === 'vehicles' && (
              <VehiclesPage
                vehicles={vehicles}
                onRefresh={refreshVehicles}
                notify={notify}
              />
            )}
            {activePage === 'routes' && (
              <RoutesPage
                network={network}
                weatherState={weatherState}
                notify={notify}
              />
            )}
            {activePage === 'agents' && (
              <AgentsPage
                agents={agents}
                onRefresh={refreshAgents}
                onRunSwarm={handleRunSwarm}
                runningSwarm={runningSwarm}
                notify={notify}
                onNavigate={setActivePage}
              />
            )}
            {activePage === 'operations' && (
              <OperationsPage
                orders={ordersData.data}
                plans={ordersData.plans}
                disasters={disasters}
                inventory={inventory}
                vehicles={vehicles}
                onRefresh={refreshOperations}
                onRunSwarm={handleRunSwarm}
                runningSwarm={runningSwarm}
                notify={notify}
              />
            )}
            {activePage === 'settings' && (
              <SettingsPage
                systemStatus={systemStatus}
                theme={theme}
                onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              />
            )}
          </Suspense>
        </main>
      </div>

      {/* Live Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 text-xs font-medium shadow-lg backdrop-blur-md ${
            toast.type === 'error'
              ? 'border-red-500/40 bg-red-950/90 text-red-100'
              : toast.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
              : 'border-cyan-500/40 bg-navy-900/95 text-slate-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
