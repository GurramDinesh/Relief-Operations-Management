import React, { useCallback, useEffect, useState } from 'react';
import { api } from './services/api';
import { NAV_ITEMS, Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardPage } from './pages/DashboardPage';
import { DisastersPage } from './pages/DisastersPage';
import { WeatherPage } from './pages/WeatherPage';
import { InventoryPage } from './pages/InventoryPage';
import { VehiclesPage } from './pages/VehiclesPage';
import { RoutesPage } from './pages/RoutesPage';
import { AgentsPage } from './pages/AgentsPage';
import { OperationsPage } from './pages/OperationsPage';
import { SettingsPage } from './pages/SettingsPage';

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

  const refreshAll = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        api.getDashboardStats(),
        api.getDisasters(),
        api.getWeather(),
        api.getInventory(),
        api.getVehicles(),
        api.getRouteNetwork(),
        api.getAgents(),
        api.getReliefOrders(),
        api.getSystemStatus(),
      ]);

      const [
        statsRes,
        disastersRes,
        weatherRes,
        invRes,
        vehRes,
        netRes,
        agentsRes,
        ordersRes,
        sysRes,
      ] = results;

      if (statsRes.status === 'fulfilled') setStats(statsRes.value.data);
      if (disastersRes.status === 'fulfilled') setDisasters(disastersRes.value.data);
      if (weatherRes.status === 'fulfilled') setWeatherState(weatherRes.value);
      if (invRes.status === 'fulfilled') setInventory(invRes.value.data);
      if (vehRes.status === 'fulfilled') setVehicles(vehRes.value.data);
      if (netRes.status === 'fulfilled') setNetwork(netRes.value.data);
      if (agentsRes.status === 'fulfilled') setAgents(agentsRes.value.data);
      if (ordersRes.status === 'fulfilled') {
        setOrdersData({ data: ordersRes.value.data, plans: ordersRes.value.plans || [] });
      }
      if (sysRes.status === 'fulfilled') setSystemStatus(sysRes.value.data);

      const firstFailed = results.find((r) => r.status === 'rejected');
      if (firstFailed) {
        notify(`Partial sync issue: ${firstFailed.reason?.message || 'Refresh failed'}`, 'error');
      }
    } catch (err) {
      notify(`Failed to sync operations data: ${err.message}`, 'error');
    }
  }, [notify]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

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
          onLoadDemo={handleLoadDemo}
          onRunSwarm={handleRunSwarm}
          loadingDemo={loadingDemo}
          runningSwarm={runningSwarm}
          storageMode={stats?.storageMode}
        />

        <main className="flex-1 p-4 sm:p-6">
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
              onRefresh={refreshAll}
              notify={notify}
            />
          )}
          {activePage === 'weather' && <WeatherPage weatherState={weatherState} />}
          {activePage === 'inventory' && (
            <InventoryPage
              inventory={inventory}
              onRefresh={refreshAll}
              notify={notify}
            />
          )}
          {activePage === 'vehicles' && (
            <VehiclesPage
              vehicles={vehicles}
              onRefresh={refreshAll}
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
              onRefresh={refreshAll}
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
              onRefresh={refreshAll}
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
