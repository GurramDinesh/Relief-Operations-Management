import dataStore from '../services/dataStore.js';
import { runWeatherAgent } from '../agents/weatherAgent.js';
import { runDisasterAgent } from '../agents/disasterAgent.js';
import { runSupplyAgent } from '../agents/supplyAgent.js';
import { runVehicleAgent } from '../agents/vehicleAgent.js';
import { runRouteAgent } from '../agents/routeAgent.js';
import { runMasterCoordinator, executeFullSwarm } from '../agents/masterCoordinator.js';

const AGENT_DEFINITIONS = [
  {
    id: 'disaster',
    name: 'Disaster Intelligence Agent',
    role: 'Incident Triage & Demand Estimation',
    purpose:
      'Analyses incoming disaster reports, evaluates severity and urgency with weather context, identifies risks, and calculates relief demand.',
  },
  {
    id: 'weather',
    name: 'Weather Intelligence Agent',
    role: 'Meteorological & Flood Risk Telemetry',
    purpose:
      'Monitors rainfall, wind, and flood alerts across affected zones and staging depots, feeding hazard signals to Disaster and Route agents.',
  },
  {
    id: 'supply',
    name: 'Supply Management Agent',
    role: 'Inventory Verification & Priority Allocation',
    purpose:
      'Checks available stock, prevents over-allocation, prioritizes critical incidents, and flags inventory shortages.',
  },
  {
    id: 'vehicle',
    name: 'Vehicle Management Agent',
    role: 'Fleet Matching & Capacity Enforcement',
    purpose:
      'Matches available flood-capable vehicles to relief allocations without exceeding capacity or double-booking fleet assets.',
  },
  {
    id: 'route',
    name: 'Route Optimization Agent',
    role: 'Hazard-Aware Corridor Selection',
    purpose:
      'Recommends safe delivery routes considering distance, weather hazards, and flooded corridors, suggesting safer alternatives.',
  },
  {
    id: 'coordinator',
    name: 'Master Coordinator Agent',
    role: 'Swarm Synthesis & Plan Generation',
    purpose:
      'Combines outputs from all 5 specialized agents, resolves conflicts, and builds human-approvable relief distribution orders.',
  },
];

function saveSwarmPlanAndOrders(results) {
  const now = new Date().toISOString();
  for (const d of dataStore.state.disasters) {
    if (d.status === 'Reported') {
      d.status = 'Assessed';
      d.updatedAt = now;
    }
  }

  const planId = `PLAN-${Date.now().toString().slice(-6)}`;
  const plan = {
    id: planId,
    createdAt: now,
    status: 'Pending Approval',
    incident: results.coordinator.incident,
    priority: results.coordinator.priority,
    weatherRisk: results.coordinator.weatherRisk,
    reasoningSummary: results.coordinator.reasoningSummary,
    warnings: results.coordinator.warnings,
    shortages: results.coordinator.shortages,
    orderIds: results.coordinator.reliefOrders.map((o) => o.id),
  };

  dataStore.state.reliefPlans.unshift(plan);
  if (dataStore.state.reliefPlans.length > 10) {
    dataStore.state.reliefPlans = dataStore.state.reliefPlans.slice(0, 10);
  }

  const committedOrders = dataStore.state.reliefOrders.filter((o) => o.status !== 'Pending');
  const proposedOrders = results.coordinator.reliefOrders.map((o) => ({
    ...o,
    planId,
  }));
  dataStore.state.reliefOrders = [...proposedOrders, ...committedOrders];

  return { plan, proposedOrders };
}

function recordAgentRun(agentId, inputSummary, output) {
  dataStore.state.agentRuns[agentId] = {
    agentId,
    status: output.status || 'Completed',
    lastExecutedAt: output.executedAt || new Date().toISOString(),
    aiEngine: output.aiEngine || 'Rule-Based Engine',
    inputSummary,
    output,
    warnings: output.warnings || [],
  };
}

export function listAgents(_req, res) {
  const agents = AGENT_DEFINITIONS.map((def) => {
    const lastRun = dataStore.state.agentRuns[def.id] || null;
    return {
      ...def,
      status: lastRun ? lastRun.status : 'Idle',
      lastExecutedAt: lastRun ? lastRun.lastExecutedAt : null,
      aiEngine: lastRun ? lastRun.aiEngine : 'Standby',
      inputSummary: lastRun ? lastRun.inputSummary : null,
      output: lastRun ? lastRun.output : null,
      warnings: lastRun ? lastRun.warnings : [],
    };
  });

  res.json({ success: true, data: agents });
}

export async function runSingleAgent(req, res) {
  const agentName = (req.params.agentName || '').toLowerCase();
  const validIds = AGENT_DEFINITIONS.map((a) => a.id);

  if (!validIds.includes(agentName)) {
    return res.status(404).json({
      success: false,
      error: `Unknown agent "${req.params.agentName}". Valid agents: ${validIds.join(', ')}.`,
    });
  }

  let output;
  let inputSummary = {};

  if (agentName === 'weather') {
    inputSummary = {
      weatherZones: dataStore.state.weather.length,
      activeDisasters: dataStore.state.disasters.filter((d) => d.status !== 'Resolved').length,
    };
    output = await runWeatherAgent({
      weather: dataStore.state.weather,
      disasters: dataStore.state.disasters,
    });
  } else if (agentName === 'disaster') {
    const weatherOutput =
      dataStore.state.agentRuns.weather?.output ||
      (await runWeatherAgent({
        weather: dataStore.state.weather,
        disasters: dataStore.state.disasters,
      }));
    inputSummary = {
      disastersCount: dataStore.state.disasters.length,
      weatherRiskInput: weatherOutput.overallWeatherRisk,
    };
    output = await runDisasterAgent({
      disasters: dataStore.state.disasters,
      weatherOutput,
    });
  } else if (agentName === 'supply') {
    const weatherOutput =
      dataStore.state.agentRuns.weather?.output ||
      (await runWeatherAgent({
        weather: dataStore.state.weather,
        disasters: dataStore.state.disasters,
      }));
    const disasterOutput =
      dataStore.state.agentRuns.disaster?.output ||
      (await runDisasterAgent({
        disasters: dataStore.state.disasters,
        weatherOutput,
      }));
    inputSummary = {
      inventoryPools: dataStore.state.inventory.length,
      incidentsAnalysed: disasterOutput.assessments.length,
    };
    output = await runSupplyAgent({
      inventory: dataStore.state.inventory,
      disasterOutput,
    });
  } else if (agentName === 'vehicle') {
    const weatherOutput =
      dataStore.state.agentRuns.weather?.output ||
      (await runWeatherAgent({
        weather: dataStore.state.weather,
        disasters: dataStore.state.disasters,
      }));
    const disasterOutput =
      dataStore.state.agentRuns.disaster?.output ||
      (await runDisasterAgent({
        disasters: dataStore.state.disasters,
        weatherOutput,
      }));
    const supplyOutput =
      dataStore.state.agentRuns.supply?.output ||
      (await runSupplyAgent({
        inventory: dataStore.state.inventory,
        disasterOutput,
      }));
    inputSummary = {
      fleetSize: dataStore.state.vehicles.length,
      allocationsCount: supplyOutput.allocations.length,
    };
    output = await runVehicleAgent({
      vehicles: dataStore.state.vehicles,
      supplyOutput,
      weatherOutput,
    });
  } else if (agentName === 'route') {
    const weatherOutput =
      dataStore.state.agentRuns.weather?.output ||
      (await runWeatherAgent({
        weather: dataStore.state.weather,
        disasters: dataStore.state.disasters,
      }));
    const disasterOutput =
      dataStore.state.agentRuns.disaster?.output ||
      (await runDisasterAgent({
        disasters: dataStore.state.disasters,
        weatherOutput,
      }));
    const supplyOutput =
      dataStore.state.agentRuns.supply?.output ||
      (await runSupplyAgent({
        inventory: dataStore.state.inventory,
        disasterOutput,
      }));
    const vehicleOutput =
      dataStore.state.agentRuns.vehicle?.output ||
      (await runVehicleAgent({
        vehicles: dataStore.state.vehicles,
        supplyOutput,
        weatherOutput,
      }));
    inputSummary = {
      assignmentsCount: vehicleOutput.assignments.length,
      blockedCorridors: weatherOutput.blockedCorridors,
    };
    output = await runRouteAgent({ vehicleOutput, weatherOutput });
  } else if (agentName === 'coordinator') {
    const results = await executeFullSwarm(dataStore.state);
    recordAgentRun('weather', { zones: dataStore.state.weather.length }, results.weather);
    recordAgentRun('disaster', { disasters: dataStore.state.disasters.length }, results.disaster);
    recordAgentRun('supply', { pools: dataStore.state.inventory.length }, results.supply);
    recordAgentRun('vehicle', { fleet: dataStore.state.vehicles.length }, results.vehicle);
    recordAgentRun('route', { routes: results.route.routes.length }, results.route);
    saveSwarmPlanAndOrders(results);
    inputSummary = {
      upstreamAgents: ['weather', 'disaster', 'supply', 'vehicle', 'route'],
      proposedOrders: results.coordinator.reliefOrders.length,
    };
    output = results.coordinator;
  }

  recordAgentRun(agentName, inputSummary, output);

  dataStore.addLog({
    category: 'AGENT',
    actor: output.agentName,
    message: `Executed ${output.agentName} (${output.aiEngine}) with ${output.warnings?.length || 0} warning(s).`,
    severity: output.warnings?.length ? 'warning' : 'info',
  });

  return res.json({ success: true, data: dataStore.state.agentRuns[agentName] });
}

export async function runAllAgents(_req, res) {
  const results = await executeFullSwarm(dataStore.state);

  recordAgentRun(
    'weather',
    {
      weatherZones: dataStore.state.weather.length,
      activeDisasters: dataStore.state.disasters.filter((d) => d.status !== 'Resolved').length,
    },
    results.weather
  );
  recordAgentRun(
    'disaster',
    {
      disastersCount: dataStore.state.disasters.length,
      weatherRisk: results.weather.overallWeatherRisk,
    },
    results.disaster
  );
  recordAgentRun(
    'supply',
    {
      inventoryPools: dataStore.state.inventory.length,
      incidentsAssessed: results.disaster.assessments.length,
    },
    results.supply
  );
  recordAgentRun(
    'vehicle',
    {
      fleetSize: dataStore.state.vehicles.length,
      supplyAllocations: results.supply.allocations.length,
    },
    results.vehicle
  );
  recordAgentRun(
    'route',
    {
      vehicleAssignments: results.vehicle.assignments.length,
      blockedCorridors: results.weather.blockedCorridors,
    },
    results.route
  );
  recordAgentRun(
    'coordinator',
    {
      collaboratingAgents: 5,
      warningsAggregated: results.coordinator.warnings.length,
    },
    results.coordinator
  );

  const { plan, proposedOrders } = saveSwarmPlanAndOrders(results);

  await dataStore.persistAll();
  dataStore.addLog({
    category: 'SWARM',
    actor: 'Master Coordinator Agent',
    message: `Full 6-agent swarm completed: generated ${proposedOrders.length} relief order(s) under ${plan.id} awaiting human approval.`,
    severity: results.coordinator.warnings.length > 0 ? 'warning' : 'success',
  });

  return res.json({
    success: true,
    data: {
      plan,
      agents: results,
    },
  });
}
