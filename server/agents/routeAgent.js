import { ROAD_NETWORK_EDGES, ROAD_NETWORK_NODES } from '../data/demoScenario.js';
import { callGoogleMapsDirections } from '../services/integrations.js';

function buildAdjacency(weatherByLoc) {
  const adj = new Map();
  for (const node of ROAD_NETWORK_NODES) {
    adj.set(node.id, []);
  }

  for (const edge of ROAD_NETWORK_EDGES) {
    const zoneWeather = edge.floodZone ? weatherByLoc.get(edge.floodZone) : null;
    const isBlocked =
      zoneWeather?.corridorBlocked ||
      (zoneWeather?.floodRisk === 'Severe' && zoneWeather?.deliveryRisk === 'Critical');
    const isHighRisk = !isBlocked && zoneWeather?.floodRisk === 'High';
    const multiplier = zoneWeather?.travelTimeMultiplier || 1.0;

    const adjustedMinutes = Math.round(edge.baseMinutes * multiplier);
    const riskPenalty = isBlocked ? 1000 : isHighRisk ? 18 : 0;

    const forward = {
      ...edge,
      target: edge.to,
      adjustedMinutes,
      cost: adjustedMinutes + riskPenalty,
      isBlocked,
      isHighRisk,
      hazardNote: isBlocked
        ? `CLOSED/UNSAFE: ${zoneWeather?.alert || 'Severe flood risk'}`
        : isHighRisk
        ? `CAUTION: ${zoneWeather?.alert || 'High flood/rain risk'}`
        : 'Passable',
    };

    const reverse = {
      ...edge,
      target: edge.from,
      adjustedMinutes,
      cost: adjustedMinutes + riskPenalty,
      isBlocked,
      isHighRisk,
      hazardNote: forward.hazardNote,
    };

    adj.get(edge.from)?.push(forward);
    adj.get(edge.to)?.push(reverse);
  }
  return adj;
}

function dijkstraPath(adj, origin, destination, allowBlocked = false) {
  if (!adj.has(origin) || !adj.has(destination)) return null;

  const dist = new Map();
  const prev = new Map();
  const visited = new Set();

  for (const node of adj.keys()) dist.set(node, Infinity);
  dist.set(origin, 0);

  while (true) {
    let current = null;
    let best = Infinity;
    for (const [node, d] of dist.entries()) {
      if (!visited.has(node) && d < best) {
        best = d;
        current = node;
      }
    }
    if (current === null || current === destination) break;
    visited.add(current);

    for (const edge of adj.get(current) || []) {
      if (!allowBlocked && edge.isBlocked) continue;
      const edgeCost = allowBlocked ? edge.baseMinutes : edge.cost;
      const alt = dist.get(current) + edgeCost;
      if (alt < dist.get(edge.target)) {
        dist.set(edge.target, alt);
        prev.set(edge.target, { node: current, edge });
      }
    }
  }

  if (!prev.has(destination) && origin !== destination) return null;

  const pathNodes = [destination];
  const edgesUsed = [];
  let cursor = destination;
  while (cursor !== origin) {
    const step = prev.get(cursor);
    if (!step) break;
    edgesUsed.unshift(step.edge);
    pathNodes.unshift(step.node);
    cursor = step.node;
  }

  const distanceKm = edgesUsed.reduce((sum, e) => sum + e.distanceKm, 0);
  const estimatedMinutes = edgesUsed.reduce((sum, e) => sum + e.adjustedMinutes, 0);
  const hasBlockedEdge = edgesUsed.some((e) => e.isBlocked);
  const hasHighRiskEdge = edgesUsed.some((e) => e.isHighRisk);
  const hazards = edgesUsed
    .filter((e) => e.isBlocked || e.isHighRisk)
    .map((e) => `${e.roadName} (${e.hazardNote})`);

  const routeRisk = hasBlockedEdge ? 'Critical' : hasHighRiskEdge ? 'Moderate' : 'Low';

  return {
    pathNodes,
    roadNames: edgesUsed.map((e) => e.roadName),
    edgesUsed: edgesUsed.map((e) => ({
      id: e.id,
      from: e.from,
      to: e.to,
      roadName: e.roadName,
      distanceKm: e.distanceKm,
      adjustedMinutes: e.adjustedMinutes,
      isBlocked: e.isBlocked,
      isHighRisk: e.isHighRisk,
      hazardNote: e.hazardNote,
    })),
    distanceKm,
    estimatedMinutes,
    routeRisk,
    hasBlockedEdge,
    hazards,
  };
}

export async function optimizeSingleRoute({
  origin,
  destination,
  weatherOutput = null,
}) {
  // Attempt Google Maps Directions if API key is configured
  const liveRoutes = await callGoogleMapsDirections(origin, destination);
  if (liveRoutes && liveRoutes.length > 0) {
    const primary = liveRoutes[0];
    const leg = primary.legs?.[0];
    return {
      origin,
      destination,
      source: 'GOOGLE_MAPS_LIVE',
      isSimulated: false,
      recommendedRoute: {
        pathNodes: [origin, destination],
        roadNames: [primary.summary || 'Google Maps Recommended Corridor'],
        distanceKm: leg?.distance?.value ? Math.round((leg.distance.value / 1000) * 10) / 10 : 0,
        estimatedMinutes: leg?.duration?.value ? Math.round(leg.duration.value / 60) : 0,
        routeRisk: 'Moderate',
        hazards: [],
      },
      alternativeRoutes: liveRoutes.slice(1, 3).map((r) => ({
        summary: r.summary,
        distanceKm: r.legs?.[0]?.distance?.value
          ? Math.round((r.legs[0].distance.value / 1000) * 10) / 10
          : 0,
        estimatedMinutes: r.legs?.[0]?.duration?.value ? Math.round(r.legs[0].duration.value / 60) : 0,
        routeRisk: 'Moderate',
        note: 'Live Google Maps alternative',
      })),
      safetyDisclaimer: 'Live Google Maps routing active. Cross-check local emergency roadblocks.',
    };
  }

  // Simulated Riverdale Route Engine
  const weatherByLoc = new Map(
    (weatherOutput?.locationReports || []).map((r) => [r.location, r])
  );
  const adj = buildAdjacency(weatherByLoc);

  // Safe route (avoiding blocked corridors)
  let safeRoute = dijkstraPath(adj, origin, destination, false);
  const directUnfiltered = dijkstraPath(adj, origin, destination, true);

  if (!safeRoute && directUnfiltered) {
    safeRoute = directUnfiltered;
  }

  if (!safeRoute) {
    return {
      origin,
      destination,
      source: 'SIMULATED',
      isSimulated: true,
      recommendedRoute: {
        pathNodes: [origin, destination],
        roadNames: ['Direct Emergency Corridor (Simulated)'],
        edgesUsed: [],
        distanceKm: 24,
        estimatedMinutes: 36,
        routeRisk: 'High',
        hazards: ['Custom location outside pre-mapped Riverdale road graph — caution advised.'],
      },
      alternativeRoutes: [],
      safetyDisclaimer:
        'Simulated route estimate — not a verified real-world safe route. Verify local road closures.',
    };
  }

  const alternativeRoutes = [];
  if (
    directUnfiltered &&
    directUnfiltered.pathNodes.join('->') !== safeRoute.pathNodes.join('->')
  ) {
    alternativeRoutes.push({
      label: directUnfiltered.hasBlockedEdge ? 'Direct Corridor (AVOID — Flood Hazard)' : 'Alternate Corridor',
      pathNodes: directUnfiltered.pathNodes,
      roadNames: directUnfiltered.roadNames,
      distanceKm: directUnfiltered.distanceKm,
      estimatedMinutes: directUnfiltered.estimatedMinutes,
      routeRisk: directUnfiltered.routeRisk,
      hazards: directUnfiltered.hazards,
      recommended: false,
    });
  }

  return {
    origin,
    destination,
    source: 'SIMULATED',
    isSimulated: true,
    recommendedRoute: safeRoute,
    alternativeRoutes,
    safetyDisclaimer:
      'Simulated route estimate — not a verified real-world safe route. Verify local road closures before dispatch.',
  };
}

/**
 * AGENT 5: ROUTE OPTIMIZATION AGENT
 * Computes weather-aware safe delivery routes for all assigned relief vehicles.
 */
export async function runRouteAgent({
  vehicleOutput = null,
  weatherOutput = null,
} = {}) {
  const startedAt = new Date().toISOString();
  const assignments = vehicleOutput?.assignments || [];
  const routes = [];
  const warnings = [];
  let usesLiveMaps = false;

  for (const assignment of assignments) {
    const result = await optimizeSingleRoute({
      origin: assignment.origin,
      destination: assignment.destination,
      weatherOutput,
    });

    if (!result.isSimulated) usesLiveMaps = true;

    if (result.alternativeRoutes.some((alt) => alt.routeRisk === 'Critical')) {
      warnings.push(
        `Rerouted ${assignment.vehicleName} (${assignment.origin} → ${assignment.destination}) onto ${result.recommendedRoute.roadNames.join(' → ')} to bypass severe flood hazards.`
      );
    }

    if (result.recommendedRoute.routeRisk === 'Critical' || result.recommendedRoute.routeRisk === 'High') {
      warnings.push(
        `Route to ${assignment.destination} carries ${result.recommendedRoute.routeRisk} weather risk; convoy escort recommended.`
      );
    }

    routes.push({
      disasterId: assignment.disasterId,
      vehicleId: assignment.vehicleId,
      vehicleName: assignment.vehicleName,
      origin: assignment.origin,
      destination: assignment.destination,
      source: result.source,
      isSimulated: result.isSimulated,
      pathNodes: result.recommendedRoute.pathNodes,
      roadNames: result.recommendedRoute.roadNames,
      edgesUsed: result.recommendedRoute.edgesUsed || [],
      estimatedDistanceKm: result.recommendedRoute.distanceKm,
      estimatedTimeMinutes: result.recommendedRoute.estimatedMinutes,
      routeRisk: result.recommendedRoute.routeRisk,
      hazards: result.recommendedRoute.hazards,
      alternativeRoutes: result.alternativeRoutes,
      safetyDisclaimer: result.safetyDisclaimer,
    });
  }

  return {
    agentId: 'route',
    agentName: 'Route Optimization Agent',
    status: 'Completed',
    executedAt: startedAt,
    aiEngine: usesLiveMaps ? 'Google Maps Platform (Live)' : 'Simulated Riverdale Route Engine',
    isSimulated: !usesLiveMaps,
    routesCount: routes.length,
    routes,
    warnings,
  };
}
