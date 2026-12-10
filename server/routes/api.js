import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  listDisasters,
  getDisasterById,
  createDisaster,
  updateDisaster,
  deleteDisaster,
} from '../controllers/disastersController.js';
import { listWeather, getWeatherByLocation } from '../controllers/weatherController.js';
import {
  listInventory,
  createInventoryItem,
  updateInventoryItem,
} from '../controllers/inventoryController.js';
import {
  listVehicles,
  createVehicle,
  updateVehicle,
} from '../controllers/vehiclesController.js';
import { optimizeRoute, getRouteNetwork } from '../controllers/routesController.js';
import {
  listAgents,
  runSingleAgent,
  runAllAgents,
} from '../controllers/agentsController.js';
import {
  listReliefOrders,
  createReliefOrder,
  approveReliefOrder,
  rejectReliefOrder,
  updateReliefOrderStatus,
} from '../controllers/reliefOrdersController.js';
import {
  getDashboardStats,
  loadDemoScenario,
  getSystemLogsAndStatus,
} from '../controllers/dashboardController.js';
import { getIntegrationStatus } from '../services/integrations.js';
import dataStore from '../services/dataStore.js';

const router = Router();

// Health check
router.get('/health', (_req, res) => {
  const storageMode = dataStore.getStorageMode();
  res.json({
    success: true,
    status: 'healthy',
    service: 'rescuenet-ai',
    timestamp: new Date().toISOString(),
    runtime: process.env.VERCEL ? 'vercel-serverless' : process.env.K_SERVICE ? 'cloud-run' : 'node-server',
    storageMode,
    isEphemeral: storageMode === 'LOCAL_DEMO',
    persistenceNotice:
      storageMode === 'LOCAL_DEMO'
        ? 'Ephemeral in-memory demo storage: data resets on restart or serverless cold start.'
        : 'Persistent cloud storage active.',
    integrations: getIntegrationStatus(),
  });
});

// Disasters
router.get('/disasters', listDisasters);
router.post('/disasters', createDisaster);
router.get('/disasters/:id', getDisasterById);
router.put('/disasters/:id', updateDisaster);
router.delete('/disasters/:id', deleteDisaster);

// Weather
router.get('/weather', asyncHandler(listWeather));
router.get('/weather/:location', getWeatherByLocation);

// Inventory
router.get('/inventory', listInventory);
router.post('/inventory', createInventoryItem);
router.put('/inventory/:id', updateInventoryItem);

// Vehicles
router.get('/vehicles', listVehicles);
router.post('/vehicles', createVehicle);
router.put('/vehicles/:id', updateVehicle);

// Routes
router.get('/routes/network', getRouteNetwork);
router.post('/routes/optimize', asyncHandler(optimizeRoute));

// AI Agents (register /run-all before /:agentName/run)
router.get('/agents', listAgents);
router.post('/agents/run-all', asyncHandler(runAllAgents));
router.post('/agents/:agentName/run', asyncHandler(runSingleAgent));

// Relief Operations
router.get('/relief-orders', listReliefOrders);
router.post('/relief-orders', asyncHandler(createReliefOrder));
router.post('/relief-orders/:id/approve', asyncHandler(approveReliefOrder));
router.post('/relief-orders/:id/reject', asyncHandler(rejectReliefOrder));
router.put('/relief-orders/:id/status', asyncHandler(updateReliefOrderStatus));

// Dashboard, Demo & System
router.get('/dashboard/stats', getDashboardStats);
router.post('/demo/load', loadDemoScenario);
router.get('/system/status', getSystemLogsAndStatus);

export default router;
