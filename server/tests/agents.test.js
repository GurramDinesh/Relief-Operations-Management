import test from 'node:test';
import assert from 'node:assert/strict';
import { createRiverdaleScenario } from '../data/demoScenario.js';
import { runWeatherAgent } from '../agents/weatherAgent.js';
import { runDisasterAgent } from '../agents/disasterAgent.js';
import { runSupplyAgent } from '../agents/supplyAgent.js';
import { runVehicleAgent } from '../agents/vehicleAgent.js';
import { optimizeSingleRoute, runRouteAgent } from '../agents/routeAgent.js';
import { executeFullSwarm } from '../agents/masterCoordinator.js';
import {
  validateDisasterInput,
  validateInventoryUpdate,
  validateVehicleCreate,
} from '../middleware/validation.js';

test('1. Disaster report validation rejects invalid inputs and accepts valid report', () => {
  const invalid = validateDisasterInput({
    title: 'Hi',
    disasterType: 'Meteor',
    affectedArea: '',
    severity: 'Extreme',
    estimatedAffectedPopulation: -10,
    description: 'short',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 4);

  const valid = validateDisasterInput({
    title: 'Southpoint Bridge Flash Flood',
    disasterType: 'Flood',
    affectedArea: 'Southpoint',
    severity: 'Critical',
    estimatedAffectedPopulation: 4200,
    description: 'Rapid water rise near Southpoint residential blocks requiring immediate boats.',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.data.status, 'Reported');
});

test('2 & 3. Weather risk assessment influences disaster severity escalation', async () => {
  const scenario = createRiverdaleScenario();
  // Create a Medium disaster in a Severe flood zone
  scenario.disasters = [
    {
      id: 'DIS-TEST',
      title: 'Test Downtown Surge',
      disasterType: 'Flood',
      affectedArea: 'Riverdale Downtown',
      severity: 'Medium',
      status: 'Reported',
      estimatedAffectedPopulation: 3000,
      description: 'Rising water levels reported near downtown canal.',
    },
  ];

  const weatherOutput = await runWeatherAgent({
    weather: scenario.weather,
    disasters: scenario.disasters,
  });
  assert.equal(weatherOutput.overallWeatherRisk, 'Critical');
  assert.ok(weatherOutput.blockedCorridors.includes('Eastbridge Crossing'));
  assert.equal(weatherOutput.isSimulated, true);

  const disasterOutput = await runDisasterAgent({
    disasters: scenario.disasters,
    weatherOutput,
  });
  assert.equal(disasterOutput.assessments.length, 1);
  assert.equal(disasterOutput.assessments[0].weatherEscalated, true);
  assert.equal(disasterOutput.assessments[0].severity, 'High');
  assert.equal(disasterOutput.assessments[0].urgency, 'Urgent');
});

test('4, 5 & 6. Supply agent respects available stock, detects shortages, and validation blocks negative inventory', async () => {
  const scenario = createRiverdaleScenario();
  const weatherOutput = await runWeatherAgent(scenario);
  const disasterOutput = await runDisasterAgent({
    disasters: scenario.disasters,
    weatherOutput,
  });
  const supplyOutput = await runSupplyAgent({
    inventory: scenario.inventory,
    disasterOutput,
  });

  // Total allocated for any item must never exceed available stock
  for (const item of scenario.inventory) {
    const totalAllocated = supplyOutput.allocations.reduce((sum, alloc) => {
      const found = alloc.allocatedItems.find((i) => i.itemId === item.id);
      return sum + (found ? found.allocatedQty : 0);
    }, 0);
    assert.ok(totalAllocated <= item.totalStock - item.reservedStock);
  }

  // Limited medical kits (85 total) across 3 zones should produce a shortage warning
  assert.ok(supplyOutput.shortages.some((s) => s.itemId === 'INV-MEDKIT'));

  // Negative stock validation check
  const negCheck = validateInventoryUpdate(
    { adjustDelta: -500 },
    { totalStock: 100, reservedStock: 20 }
  );
  assert.equal(negCheck.valid, false);

  const belowReservedCheck = validateInventoryUpdate(
    { totalStock: 10 },
    { totalStock: 100, reservedStock: 20 }
  );
  assert.equal(belowReservedCheck.valid, false);
});

test('7 & 8. Vehicle agent excludes unavailable vehicles and strictly enforces vehicle capacity', async () => {
  const scenario = createRiverdaleScenario();
  const weatherOutput = await runWeatherAgent(scenario);
  const disasterOutput = await runDisasterAgent({
    disasters: scenario.disasters,
    weatherOutput,
  });
  const supplyOutput = await runSupplyAgent({
    inventory: scenario.inventory,
    disasterOutput,
  });
  const vehicleOutput = await runVehicleAgent({
    vehicles: scenario.vehicles,
    supplyOutput,
    weatherOutput,
  });

  // VEH-05 is Unavailable and must never be assigned
  assert.equal(
    vehicleOutput.assignments.some((a) => a.vehicleId === 'VEH-05'),
    false
  );

  // Every assignment must stay within vehicle capacity & no duplicate vehicles
  const seenVehicles = new Set();
  for (const assignment of vehicleOutput.assignments) {
    assert.ok(assignment.assignedUnits <= assignment.vehicleCapacity);
    assert.equal(seenVehicles.has(assignment.vehicleId), false);
    seenVehicles.add(assignment.vehicleId);
  }

  // Vehicle creation rejects zero/negative capacity
  const badVeh = validateVehicleCreate({
    name: 'Test Van',
    vehicleType: 'Van',
    capacity: 0,
  });
  assert.equal(badVeh.valid, false);
});

test('9. Route optimization avoids flooded Eastbridge Crossing and selects Southpoint Bypass', async () => {
  const scenario = createRiverdaleScenario();
  const weatherOutput = await runWeatherAgent(scenario);

  const route = await optimizeSingleRoute({
    origin: 'Metro Central Depot',
    destination: 'Riverdale Downtown',
    weatherOutput,
  });

  assert.equal(route.isSimulated, true);
  assert.equal(route.recommendedRoute.pathNodes.includes('Eastbridge Crossing'), false);
  assert.ok(route.recommendedRoute.pathNodes.includes('Southpoint Bypass'));
  assert.ok(route.alternativeRoutes.some((alt) => alt.routeRisk === 'Critical'));
});

test('10. Master Coordinator executes full 6-agent swarm and builds structured relief orders', async () => {
  const scenario = createRiverdaleScenario();
  const swarm = await executeFullSwarm(scenario);

  assert.equal(swarm.coordinator.priority, 'Critical');
  assert.ok(swarm.coordinator.reliefOrders.length >= 2);
  assert.ok(swarm.coordinator.reasoningSummary.length > 20);
  assert.ok(Array.isArray(swarm.coordinator.warnings));
  assert.equal(swarm.coordinator.reliefOrders[0].status, 'Pending');
});
