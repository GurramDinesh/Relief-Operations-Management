import dataStore from '../services/dataStore.js';
import { getIntegrationStatus } from '../services/integrations.js';

export function getDashboardStats(_req, res) {
  const { disasters, inventory, vehicles, reliefOrders, weather, agentRuns, activityLogs } =
    dataStore.state;

  const activeDisasters = disasters.filter((d) => d.status !== 'Resolved');
  const criticalIncidents = activeDisasters.filter((d) => d.severity === 'Critical');

  const totalAvailableUnits = inventory.reduce(
    (sum, item) => sum + dataStore.getAvailableStock(item),
    0
  );
  const totalReservedUnits = inventory.reduce((sum, item) => sum + item.reservedStock, 0);
  const totalDistributedUnits = inventory.reduce((sum, item) => sum + item.distributedStock, 0);
  const lowStockCount = inventory.filter(
    (item) => dataStore.getAvailableStock(item) <= item.minThreshold
  ).length;

  const availableVehicles = vehicles.filter((v) => v.status === 'Available').length;
  const assignedVehicles = vehicles.filter((v) => v.status === 'Assigned').length;
  const inTransitVehicles = vehicles.filter((v) => v.status === 'In Transit').length;
  const unavailableVehicles = vehicles.filter((v) => v.status === 'Unavailable').length;

  const activeOrders = reliefOrders.filter((o) =>
    ['Pending', 'Approved', 'Assigned', 'In Transit'].includes(o.status)
  ).length;
  const completedDeliveries = reliefOrders.filter((o) => o.status === 'Delivered').length;

  const weatherAlerts = weather.filter(
    (w) => w.floodRisk === 'Severe' || w.floodRisk === 'High' || w.deliveryRisk === 'Critical'
  );

  const severityBreakdown = {
    Critical: activeDisasters.filter((d) => d.severity === 'Critical').length,
    High: activeDisasters.filter((d) => d.severity === 'High').length,
    Medium: activeDisasters.filter((d) => d.severity === 'Medium').length,
    Low: activeDisasters.filter((d) => d.severity === 'Low').length,
  };

  res.json({
    success: true,
    data: {
      kpis: {
        totalActiveDisasters: activeDisasters.length,
        criticalIncidents: criticalIncidents.length,
        availableSupplyUnits: totalAvailableUnits,
        reservedSupplyUnits: totalReservedUnits,
        distributedSupplyUnits: totalDistributedUnits,
        lowStockCount,
        availableVehicles,
        totalVehicles: vehicles.length,
        activeReliefOrders: activeOrders,
        deliveriesCompleted: completedDeliveries,
        weatherAlertsCount: weatherAlerts.length,
      },
      charts: {
        severityBreakdown,
        inventoryOverview: inventory.map((item) => ({
          id: item.id,
          name: item.name,
          available: dataStore.getAvailableStock(item),
          reserved: item.reservedStock,
          distributed: item.distributedStock,
          minThreshold: item.minThreshold,
          unit: item.unit,
        })),
        fleetOverview: {
          Available: availableVehicles,
          Assigned: assignedVehicles,
          'In Transit': inTransitVehicles,
          Unavailable: unavailableVehicles,
        },
      },
      weatherSummary: {
        source: 'SIMULATED',
        isSimulated: true,
        alerts: weatherAlerts,
      },
      recentIncidents: disasters.slice(0, 5),
      recentActivity: activityLogs.slice(0, 12),
      agentsOverview: ['disaster', 'weather', 'supply', 'vehicle', 'route', 'coordinator'].map(
        (id) => {
          const run = agentRuns[id];
          return {
            agentId: id,
            status: run ? run.status : 'Idle',
            lastExecutedAt: run ? run.lastExecutedAt : null,
            aiEngine: run ? run.aiEngine : 'Standby',
            warningsCount: run ? run.warnings.length : 0,
          };
        }
      ),
      integrations: getIntegrationStatus(),
      storageMode: dataStore.getStorageMode(),
      isEphemeral: dataStore.getStorageMode() === 'LOCAL_DEMO',
    },
  });
}

export function loadDemoScenario(_req, res) {
  const state = dataStore.loadDemoScenario();
  res.json({
    success: true,
    message: 'Riverdale Flood Emergency demo scenario loaded.',
    data: {
      disasters: state.disasters.length,
      weatherZones: state.weather.length,
      inventoryItems: state.inventory.length,
      vehicles: state.vehicles.length,
    },
  });
}

export function getSystemLogsAndStatus(req, res) {
  const limitRaw = Number(req.query.limit);
  const offsetRaw = Number(req.query.offset);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(200, Math.round(limitRaw)) : 100;
  const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? Math.round(offsetRaw) : 0;

  const allLogs = dataStore.state.activityLogs;
  res.json({
    success: true,
    data: {
      activityLogs: allLogs.slice(offset, offset + limit),
      totalLogs: allLogs.length,
      agentRuns: Object.values(dataStore.state.agentRuns),
      integrations: getIntegrationStatus(),
      storageMode: dataStore.getStorageMode(),
      isEphemeral: dataStore.getStorageMode() === 'LOCAL_DEMO',
      runtime: process.env.VERCEL ? 'vercel-serverless' : process.env.K_SERVICE ? 'cloud-run' : 'node-server',
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
    },
  });
}
