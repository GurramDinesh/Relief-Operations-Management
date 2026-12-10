import dataStore from '../services/dataStore.js';
import { validateRouteRequest } from '../middleware/validation.js';
import { evaluateWeatherTelemetry } from '../agents/weatherAgent.js';
import { optimizeSingleRoute } from '../agents/routeAgent.js';
import { ROAD_NETWORK_NODES, ROAD_NETWORK_EDGES } from '../data/demoScenario.js';

export async function optimizeRoute(req, res) {
  const validation = validateRouteRequest(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      error: validation.errors.join(' '),
      details: validation.errors,
    });
  }

  const weatherOutput = evaluateWeatherTelemetry({
    weather: dataStore.state.weather,
    disasters: dataStore.state.disasters,
  });

  const routeResult = await optimizeSingleRoute({
    origin: validation.data.origin,
    destination: validation.data.destination,
    weatherOutput,
  });

  dataStore.addLog({
    category: 'ROUTE',
    actor: 'Route Optimization Agent',
    message: `Calculated ${routeResult.source} route from ${validation.data.origin} to ${validation.data.destination} (${routeResult.recommendedRoute.distanceKm} km, ~${routeResult.recommendedRoute.estimatedMinutes} min, Risk: ${routeResult.recommendedRoute.routeRisk}).`,
    severity: routeResult.recommendedRoute.routeRisk === 'Critical' ? 'warning' : 'info',
  });

  return res.json({
    success: true,
    data: routeResult,
    network: {
      nodes: ROAD_NETWORK_NODES,
      edges: ROAD_NETWORK_EDGES,
    },
  });
}

export function getRouteNetwork(_req, res) {
  res.json({
    success: true,
    data: {
      nodes: ROAD_NETWORK_NODES,
      edges: ROAD_NETWORK_EDGES,
    },
  });
}
