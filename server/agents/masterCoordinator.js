import { callGeminiJSON } from '../services/integrations.js';
import { runWeatherAgent } from './weatherAgent.js';
import { runDisasterAgent } from './disasterAgent.js';
import { runSupplyAgent } from './supplyAgent.js';
import { runVehicleAgent } from './vehicleAgent.js';
import { runRouteAgent } from './routeAgent.js';

/**
 * AGENT 6: MASTER COORDINATOR AGENT
 * Synthesizes outputs from all 5 specialized agents, resolves conflicts,
 * generates coordinated relief distribution orders for human approval,
 * and explains why each recommendation was made.
 */
export async function runMasterCoordinator({
  weatherOutput,
  disasterOutput,
  supplyOutput,
  vehicleOutput,
  routeOutput,
}) {
  const startedAt = new Date().toISOString();
  const assessments = disasterOutput?.assessments || [];
  const assignments = vehicleOutput?.assignments || [];
  const routes = routeOutput?.routes || [];

  const assessmentByDisaster = new Map(assessments.map((a) => [a.disasterId, a]));
  const routeByVehicle = new Map(routes.map((r) => [`${r.vehicleId}:${r.disasterId}`, r]));

  const reliefOrders = assignments.map((assignment, idx) => {
    const assessment = assessmentByDisaster.get(assignment.disasterId);
    const route = routeByVehicle.get(`${assignment.vehicleId}:${assignment.disasterId}`);

    const orderId = `ORD-${Date.now().toString().slice(-5)}-${idx + 1}`;
    const priority = assessment?.severity || assignment.priority || 'High';

    return {
      id: orderId,
      disasterId: assignment.disasterId,
      incidentTitle: assignment.incidentTitle,
      priority,
      urgency: assessment?.urgency || 'Urgent',
      origin: assignment.origin,
      destination: assignment.destination,
      vehicleId: assignment.vehicleId,
      vehicleName: assignment.vehicleName,
      vehicleType: assignment.vehicleType,
      vehicleCapacity: assignment.vehicleCapacity,
      assignedUnits: assignment.assignedUnits,
      supplies: assignment.cargoManifest,
      route: route
        ? {
            pathNodes: route.pathNodes,
            roadNames: route.roadNames,
            estimatedDistanceKm: route.estimatedDistanceKm,
            estimatedTimeMinutes: route.estimatedTimeMinutes,
            routeRisk: route.routeRisk,
            hazards: route.hazards,
            isSimulated: route.isSimulated,
            source: route.source,
            alternativeRoutes: route.alternativeRoutes,
          }
        : null,
      status: 'Pending',
      approvalStatus: 'Awaiting Approval',
      rationale: `Prioritized as ${priority} (${assessment?.urgency || 'Urgent'}) for ${assignment.destination}. Assigned ${assignment.vehicleName} (${assignment.assignedUnits}/${assignment.vehicleCapacity} units) via ${route?.roadNames?.join(' → ') || 'primary corridor'} (${route?.estimatedDistanceKm ?? 'N/A'} km, ~${route?.estimatedTimeMinutes ?? 'N/A'} min, ${route?.routeRisk ?? 'Unknown'} risk).`,
      createdAt: startedAt,
      updatedAt: startedAt,
    };
  });

  // Aggregate unique warnings across all agents
  const allWarnings = [
    ...(disasterOutput?.warnings || []),
    ...(weatherOutput?.warnings || []),
    ...(supplyOutput?.warnings || []),
    ...(vehicleOutput?.warnings || []),
    ...(routeOutput?.warnings || []),
  ];
  const uniqueWarnings = [...new Set(allWarnings)];

  const topIncident = assessments[0]?.title || 'Multi-Zone Emergency';
  const topPriority = assessments[0]?.severity || 'Medium';

  let aiEngine = 'Deterministic Master Coordinator';
  let reasoningSummary =
    reliefOrders.length > 0
      ? `Coordinated ${reliefOrders.length} relief order(s) across ${assessments.length} active incident(s), led by ${topIncident} (${topPriority} priority). Weather risk is ${weatherOutput?.overallWeatherRisk || 'Moderate'}${
          weatherOutput?.blockedCorridors?.length
            ? ` with ${weatherOutput.blockedCorridors.join(', ')} bypassed`
            : ''
        }. ${
          supplyOutput?.shortages?.length
            ? `Flagged ${supplyOutput.shortages.length} supply shortage(s) for command review.`
            : 'All requested supplies matched within stock limits.'
        } Human approval is required before locking inventory and dispatching fleet.`
      : 'No dispatchable relief orders generated because no active incidents or available resources matched.';

  if (reliefOrders.length > 0) {
    const geminiSummary = await callGeminiJSON({
      systemInstruction:
        'You are the Master Coordinator Agent for RescueNet AI. Write a concise 2-3 sentence operational reasoningSummary explaining the proposed relief plan, route detours, and any supply shortages. Return JSON {"reasoningSummary": "..."}.',
      userPrompt: JSON.stringify({
        incident: topIncident,
        priority: topPriority,
        weatherRisk: weatherOutput?.overallWeatherRisk,
        blockedCorridors: weatherOutput?.blockedCorridors,
        orders: reliefOrders.map((o) => ({
          destination: o.destination,
          priority: o.priority,
          vehicle: o.vehicleName,
          units: o.assignedUnits,
          route: o.route?.roadNames,
          etaMin: o.route?.estimatedTimeMinutes,
        })),
        shortagesCount: supplyOutput?.shortages?.length || 0,
      }),
    });

    if (geminiSummary?.reasoningSummary) {
      aiEngine = 'Google Gemini API';
      reasoningSummary = geminiSummary.reasoningSummary;
    }
  }

  return {
    agentId: 'coordinator',
    agentName: 'Master Coordinator Agent',
    status: 'Completed',
    executedAt: startedAt,
    aiEngine,
    incident: topIncident,
    priority: topPriority,
    weatherRisk: weatherOutput?.overallWeatherRisk || 'Low',
    availableSupplies: supplyOutput?.inventorySummary || [],
    shortages: supplyOutput?.shortages || [],
    assignedVehicles: vehicleOutput?.assignments || [],
    recommendedRoutes: routeOutput?.routes || [],
    reliefOrders,
    warnings: uniqueWarnings,
    reasoningSummary,
  };
}

/**
 * Executes the complete 6-agent emergency logistics swarm in collaborative order:
 * Weather -> Disaster -> Supply -> Vehicle -> Route -> Master Coordinator
 */
export async function executeFullSwarm(state) {
  const weatherOutput = await runWeatherAgent({
    weather: state.weather,
    disasters: state.disasters,
  });

  const disasterOutput = await runDisasterAgent({
    disasters: state.disasters,
    weatherOutput,
  });

  const supplyOutput = await runSupplyAgent({
    inventory: state.inventory,
    disasterOutput,
  });

  const vehicleOutput = await runVehicleAgent({
    vehicles: state.vehicles,
    supplyOutput,
    weatherOutput,
  });

  const routeOutput = await runRouteAgent({
    vehicleOutput,
    weatherOutput,
  });

  const coordinatorOutput = await runMasterCoordinator({
    weatherOutput,
    disasterOutput,
    supplyOutput,
    vehicleOutput,
    routeOutput,
  });

  return {
    weather: weatherOutput,
    disaster: disasterOutput,
    supply: supplyOutput,
    vehicle: vehicleOutput,
    route: routeOutput,
    coordinator: coordinatorOutput,
  };
}
