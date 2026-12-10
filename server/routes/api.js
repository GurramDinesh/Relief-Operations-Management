import { Router } from 'express';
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
  res.json({
    success: true,
    status: 'healthy',
    service: 'rescuenet-ai',
    timestamp: new Date().toISOString(),
    storageMode: dataStore.getStorageMode(),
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
router.get('/weather', listWeather);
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
router.post('/routes/optimize', optimizeRoute);

// AI Agents (register /run-all before /:agentName/run)
router.get('/agents', listAgents);
router.post('/agents/run-all', runAllAgents);
router.post('/agents/:agentName/run', runSingleAgent);

// Relief Operations
router.get('/relief-orders', listReliefOrders);
router.post('/relief-orders', createReliefOrder);
router.post('/relief-orders/:id/approve', approveReliefOrder);
router.post('/relief-orders/:id/reject', rejectReliefOrder);
router.put('/relief-orders/:id/status', updateReliefOrderStatus);

// Dashboard, Demo & System
router.get('/dashboard/stats', getDashboardStats);
router.post('/demo/load', loadDemoScenario);
router.get('/system/status', getSystemLogsAndStatus);

export default router;
