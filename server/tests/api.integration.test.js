import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../app.js';
import dataStore from '../services/dataStore.js';

let server;
let baseUrl;

async function apiFetch(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await res.json();
  return { status: res.status, body };
}

test.before(async () => {
  dataStore.loadDemoScenario();
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  dataStore.setPersistenceHook(null);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('11. Riverdale demo approval reserves all supplies, reduces available stock, and assigns VEH-03 exclusively', async () => {
  const loadRes = await apiFetch('/api/demo/load', { method: 'POST' });
  assert.equal(loadRes.status, 200);

  const invBeforeRes = await apiFetch('/api/inventory');
  const invBeforeMap = new Map(invBeforeRes.body.data.map((i) => [i.id, i]));

  const swarmRes = await apiFetch('/api/agents/run-all', { method: 'POST' });
  assert.equal(swarmRes.status, 200);
  const proposedOrders = swarmRes.body.data.agents.coordinator.reliefOrders;
  assert.ok(proposedOrders.length >= 2);

  // First Riverdale order targets Riverdale Downtown using VEH-03 Atlas Heavy Relief Carrier
  const veh03Order = proposedOrders.find((o) => o.vehicleId === 'VEH-03');
  assert.ok(veh03Order, 'Expected first Riverdale order to use VEH-03');
  assert.equal(veh03Order.status, 'Pending');

  // Approve VEH-03 order
  const approveRes = await apiFetch(`/api/relief-orders/${veh03Order.id}/approve`, {
    method: 'POST',
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.body.data.status, 'Approved');
  assert.equal(approveRes.body.data.resourcesReserved, true);

  // Verify EVERY allocated supply quantity was reserved and availableStock dropped by same amount
  const invAfterRes = await apiFetch('/api/inventory');
  const invAfterMap = new Map(invAfterRes.body.data.map((i) => [i.id, i]));

  for (const line of veh03Order.supplies) {
    const before = invBeforeMap.get(line.itemId);
    const after = invAfterMap.get(line.itemId);
    assert.equal(
      after.reservedStock,
      before.reservedStock + line.allocatedQty,
      `Expected reservedStock for ${line.itemId} to increase by ${line.allocatedQty}`
    );
    assert.equal(
      after.availableStock,
      before.availableStock - line.allocatedQty,
      `Expected availableStock for ${line.itemId} to decrease by ${line.allocatedQty}`
    );
    assert.equal(after.availableStock, after.totalStock - after.reservedStock);
  }

  // Verify VEH-03 status changed to Assigned with linked order and destination
  const vehRes = await apiFetch('/api/vehicles');
  const veh03 = vehRes.body.data.find((v) => v.id === 'VEH-03');
  assert.equal(veh03.status, 'Assigned');
  assert.equal(veh03.assignedOrderId, veh03Order.id);
  assert.equal(veh03.assignedDestination, veh03Order.destination);

  // Verify VEH-03 cannot be assigned to another order (manual create -> 409)
  const conflictCreate = await apiFetch('/api/relief-orders', {
    method: 'POST',
    body: JSON.stringify({
      destination: 'Oakwood Heights',
      vehicleId: 'VEH-03',
      priority: 'High',
      supplies: [{ itemId: 'INV-WATER', allocatedQty: 10 }],
    }),
  });
  assert.equal(conflictCreate.status, 409);

  // Verify double-approval is blocked (409)
  const doubleApprove = await apiFetch(`/api/relief-orders/${veh03Order.id}/approve`, {
    method: 'POST',
  });
  assert.equal(doubleApprove.status, 409);
});

test('12. Approval re-validates inventory & rolls back completely if validation or persistence fails', async () => {
  await apiFetch('/api/demo/load', { method: 'POST' });
  const swarmRes = await apiFetch('/api/agents/run-all', { method: 'POST' });
  const ord1 = swarmRes.body.data.agents.coordinator.reliefOrders[0];

  // Reduce INV-MEDKIT stock after swarm run so it is insufficient at approval time
  const medkitLine = ord1.supplies.find((s) => s.itemId === 'INV-MEDKIT');
  assert.ok(medkitLine && medkitLine.allocatedQty > 5);

  const reduceRes = await apiFetch('/api/inventory/INV-MEDKIT', {
    method: 'PUT',
    body: JSON.stringify({ totalStock: 5 }),
  });
  assert.equal(reduceRes.status, 200);

  // Attempt approval -> must fail with 409 and NOT reserve INV-WATER or assign VEH-03
  const failedApprove = await apiFetch(`/api/relief-orders/${ord1.id}/approve`, {
    method: 'POST',
  });
  assert.equal(failedApprove.status, 409);

  const invCheck = await apiFetch('/api/inventory');
  for (const item of invCheck.body.data) {
    assert.equal(item.reservedStock, 0, `No partial reservation allowed on ${item.id}`);
  }
  const vehCheck = await apiFetch('/api/vehicles');
  const veh03 = vehCheck.body.data.find((v) => v.id === ord1.vehicleId);
  assert.equal(veh03.status, 'Available');
  assert.equal(veh03.assignedOrderId, null);

  // Restore INV-MEDKIT stock, then simulate persistence failure mid-approval -> must roll back!
  await apiFetch('/api/inventory/INV-MEDKIT', {
    method: 'PUT',
    body: JSON.stringify({ totalStock: 85 }),
  });

  dataStore.setPersistenceHook(async () => {
    throw new Error('Simulated Firestore write failure');
  });

  const rollbackRes = await apiFetch(`/api/relief-orders/${ord1.id}/approve`, {
    method: 'POST',
  });
  assert.equal(rollbackRes.status, 500);
  dataStore.setPersistenceHook(null);

  // Confirm full rollback: order still Pending, reservedStock 0, vehicle Available
  const ordersAfterRollback = await apiFetch('/api/relief-orders');
  const sameOrder = ordersAfterRollback.body.data.find((o) => o.id === ord1.id);
  assert.equal(sameOrder.status, 'Pending');

  const invAfterRollback = await apiFetch('/api/inventory');
  for (const item of invAfterRollback.body.data) {
    assert.equal(item.reservedStock, 0);
  }
  const vehAfterRollback = await apiFetch('/api/vehicles');
  assert.equal(
    vehAfterRollback.body.data.find((v) => v.id === ord1.vehicleId).status,
    'Available'
  );
});

test('13. Delivery completion moves reserved inventory to distributedStock and frees vehicle; rejection & cancellation release reservations', async () => {
  await apiFetch('/api/demo/load', { method: 'POST' });
  const swarmRes = await apiFetch('/api/agents/run-all', { method: 'POST' });
  const orders = swarmRes.body.data.agents.coordinator.reliefOrders;
  const order1 = orders[0];
  const order2 = orders[1];
  const order3 = orders[2];

  // Approve order1 and complete delivery: Approved -> Assigned -> In Transit -> Delivered
  assert.equal((await apiFetch(`/api/relief-orders/${order1.id}/approve`, { method: 'POST' })).status, 200);
  assert.equal(
    (
      await apiFetch(`/api/relief-orders/${order1.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Assigned' }),
      })
    ).status,
    200
  );
  assert.equal(
    (
      await apiFetch(`/api/relief-orders/${order1.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'In Transit' }),
      })
    ).status,
    200
  );

  // While In Transit, vehicle must be In Transit
  const midVeh = (await apiFetch('/api/vehicles')).body.data.find((v) => v.id === order1.vehicleId);
  assert.equal(midVeh.status, 'In Transit');

  const deliveredRes = await apiFetch(`/api/relief-orders/${order1.id}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'Delivered' }),
  });
  assert.equal(deliveredRes.status, 200);
  assert.equal(deliveredRes.body.data.status, 'Delivered');

  // Reserved stock moved to distributedStock, vehicle returned to Available at destination
  const invAfterDeliver = new Map((await apiFetch('/api/inventory')).body.data.map((i) => [i.id, i]));
  for (const line of order1.supplies) {
    const item = invAfterDeliver.get(line.itemId);
    assert.equal(item.reservedStock, 0);
    assert.equal(item.distributedStock, line.allocatedQty);
  }
  const doneVeh = (await apiFetch('/api/vehicles')).body.data.find((v) => v.id === order1.vehicleId);
  assert.equal(doneVeh.status, 'Available');
  assert.equal(doneVeh.assignedOrderId, null);
  assert.equal(doneVeh.currentLocation, order1.destination);

  // Reject order2 -> no reservations locked
  const rejectRes = await apiFetch(`/api/relief-orders/${order2.id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason: 'Awaiting airlift confirmation' }),
  });
  assert.equal(rejectRes.status, 200);
  assert.equal(rejectRes.body.data.status, 'Rejected');

  // Approve order3, then cancel it -> reservedStock returns to 0 and vehicle returns to Available
  assert.equal((await apiFetch(`/api/relief-orders/${order3.id}/approve`, { method: 'POST' })).status, 200);
  const cancelRes = await apiFetch(`/api/relief-orders/${order3.id}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'Cancelled' }),
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.data.status, 'Cancelled');

  const invAfterCancel = (await apiFetch('/api/inventory')).body.data;
  for (const item of invAfterCancel) {
    assert.equal(item.reservedStock, 0);
  }
  const vehAfterCancel = (await apiFetch('/api/vehicles')).body.data.find(
    (v) => v.id === order3.vehicleId
  );
  assert.equal(vehAfterCancel.status, 'Available');
  assert.equal(vehAfterCancel.assignedOrderId, null);

  // Dashboard stats match actual distributed & completed deliveries
  const dashRes = await apiFetch('/api/dashboard/stats');
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.body.data.kpis.deliveriesCompleted, 1);
  assert.equal(dashRes.body.data.kpis.distributedSupplyUnits, order1.assignedUnits);
  assert.equal(dashRes.body.data.kpis.reservedSupplyUnits, 0);
});

test('14. API error handling rejects invalid requests cleanly', async () => {
  await apiFetch('/api/demo/load', { method: 'POST' });

  const badDisaster = await apiFetch('/api/disasters', {
    method: 'POST',
    body: JSON.stringify({ title: 'X' }),
  });
  assert.equal(badDisaster.status, 400);
  assert.equal(badDisaster.body.success, false);

  const missingAgent = await apiFetch('/api/agents/nonexistent/run', { method: 'POST' });
  assert.equal(missingAgent.status, 404);

  const missingRoute = await apiFetch('/api/does-not-exist');
  assert.equal(missingRoute.status, 404);

  // Non-object JSON body rejected
  const arrayBody = await apiFetch('/api/disasters', {
    method: 'POST',
    body: JSON.stringify(['not', 'an', 'object']),
  });
  assert.equal(arrayBody.status, 400);

  // Malformed URI encoding on weather location returns 400 instead of 500
  const badUri = await apiFetch('/api/weather/%E0%A4%A');
  assert.equal(badUri.status, 400);
});

test('15. Concurrent relief order approvals serialize safely with zero race or double-booking', async () => {
  await apiFetch('/api/demo/load', { method: 'POST' });

  const orderARes = await apiFetch('/api/relief-orders', {
    method: 'POST',
    body: JSON.stringify({
      destination: 'Riverdale North',
      vehicleId: 'VEH-02',
      priority: 'High',
      supplies: [{ itemId: 'INV-WATER', allocatedQty: 50 }],
    }),
  });
  const orderBRes = await apiFetch('/api/relief-orders', {
    method: 'POST',
    body: JSON.stringify({
      destination: 'Oakwood Heights',
      vehicleId: 'VEH-02',
      priority: 'High',
      supplies: [{ itemId: 'INV-WATER', allocatedQty: 50 }],
    }),
  });
  assert.equal(orderARes.status, 201);
  assert.equal(orderBRes.status, 201);

  const [resA, resB] = await Promise.all([
    apiFetch(`/api/relief-orders/${orderARes.body.data.id}/approve`, { method: 'POST' }),
    apiFetch(`/api/relief-orders/${orderBRes.body.data.id}/approve`, { method: 'POST' }),
  ]);

  const statuses = [resA.status, resB.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);

  // Exactly 50 units reserved (never 100) and VEH-02 assigned to the winning order only
  const water = (await apiFetch('/api/inventory')).body.data.find((i) => i.id === 'INV-WATER');
  assert.equal(water.reservedStock, 50);

  const veh02 = (await apiFetch('/api/vehicles')).body.data.find((v) => v.id === 'VEH-02');
  assert.equal(veh02.status, 'Assigned');
});

test('16. Full CRUD coverage: disasters, inventory, vehicles, weather, routes, agents, and pagination', async () => {
  await apiFetch('/api/demo/load', { method: 'POST' });

  // Disasters CRUD
  const createDis = await apiFetch('/api/disasters', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Eastside Retaining Wall Failure',
      disasterType: 'Landslide',
      affectedArea: 'Oakwood Heights',
      severity: 'High',
      estimatedAffectedPopulation: 1800,
      description: 'Retaining wall collapsed blocking secondary access road.',
    }),
  });
  assert.equal(createDis.status, 201);
  const disId = createDis.body.data.id;

  assert.equal((await apiFetch(`/api/disasters/${disId}`)).status, 200);
  const updateDis = await apiFetch(`/api/disasters/${disId}`, {
    method: 'PUT',
    body: JSON.stringify({ severity: 'Critical', status: 'Assessed' }),
  });
  assert.equal(updateDis.status, 200);
  assert.equal(updateDis.body.data.severity, 'Critical');

  // Cannot delete a disaster linked to an active approved relief order
  const swarmRes = await apiFetch('/api/agents/run-all', { method: 'POST' });
  const linkedOrder = swarmRes.body.data.agents.coordinator.reliefOrders.find(
    (o) => o.disasterId === 'DIS-101'
  );
  assert.equal((await apiFetch(`/api/relief-orders/${linkedOrder.id}/approve`, { method: 'POST' })).status, 200);
  const blockedDelete = await apiFetch('/api/disasters/DIS-101', { method: 'DELETE' });
  assert.equal(blockedDelete.status, 409);

  // Unlinked disaster deletes cleanly
  assert.equal((await apiFetch(`/api/disasters/${disId}`, { method: 'DELETE' })).status, 200);

  // Inventory create & negative stock protection
  const newInv = await apiFetch('/api/inventory', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Solar Lanterns',
      category: 'Equipment',
      unit: 'units',
      totalStock: 100,
      minThreshold: 20,
    }),
  });
  assert.equal(newInv.status, 201);
  const badStock = await apiFetch(`/api/inventory/${newInv.body.data.id}`, {
    method: 'PUT',
    body: JSON.stringify({ adjustDelta: -150 }),
  });
  assert.equal(badStock.status, 400);

  // Vehicle create & guard against manual Assigned status
  const newVeh = await apiFetch('/api/vehicles', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Scout Utility 4x4',
      vehicleType: 'Utility 4x4',
      currentLocation: 'Metro Central Depot',
      capacity: 200,
      floodCapable: true,
    }),
  });
  assert.equal(newVeh.status, 201);
  const manualAssign = await apiFetch(`/api/vehicles/${newVeh.body.data.id}`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'Assigned' }),
  });
  assert.equal(manualAssign.status, 409);

  // Weather & route optimization endpoints
  const weatherLoc = await apiFetch('/api/weather/Riverdale%20Downtown');
  assert.equal(weatherLoc.status, 200);
  assert.equal(weatherLoc.body.isSimulated, true);

  const routeOpt = await apiFetch('/api/routes/optimize', {
    method: 'POST',
    body: JSON.stringify({
      origin: 'Metro Central Depot',
      destination: 'Riverdale Downtown',
    }),
  });
  assert.equal(routeOpt.status, 200);
  assert.equal(
    routeOpt.body.data.recommendedRoute.pathNodes.includes('Eastbridge Crossing'),
    false
  );

  // Single agent run & paginated system logs
  const singleAgent = await apiFetch('/api/agents/weather/run', { method: 'POST' });
  assert.equal(singleAgent.status, 200);

  const logsPage = await apiFetch('/api/system/status?limit=2&offset=0');
  assert.equal(logsPage.status, 200);
  assert.ok(logsPage.body.data.activityLogs.length <= 2);
  assert.ok(logsPage.body.data.totalLogs >= logsPage.body.data.activityLogs.length);
});

test('17. Vercel serverless handler initializes safely on cold start and routes /api endpoints', async () => {
  const { default: serverlessHandler } = await import('../../api/index.js');
  const serverlessHttp = http.createServer((req, res) => {
    serverlessHandler(req, res);
  });

  await new Promise((resolve) => serverlessHttp.listen(0, '127.0.0.1', resolve));
  const port = serverlessHttp.address().port;
  const serverlessBase = `http://127.0.0.1:${port}`;

  try {
    // Health endpoint reports ephemeral LOCAL_DEMO mode honestly
    const healthRes = await fetch(`${serverlessBase}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.status, 'healthy');
    assert.equal(healthBody.storageMode, 'LOCAL_DEMO');
    assert.equal(healthBody.isEphemeral, true);

    // Direct /api/index.js URL normalization check
    const normalizedHealth = await fetch(`${serverlessBase}/api/index.js/health`);
    assert.equal(normalizedHealth.status, 200);

    // Non-API routes are not served by serverless API handler (delegated to Vercel static CDN)
    const staticCheck = await fetch(`${serverlessBase}/`);
    assert.equal(staticCheck.status, 404);

    // Full Riverdale workflow via serverless handler
    const loadRes = await fetch(`${serverlessBase}/api/demo/load`, { method: 'POST' });
    assert.equal(loadRes.status, 200);

    const swarmRes = await fetch(`${serverlessBase}/api/agents/run-all`, { method: 'POST' });
    assert.equal(swarmRes.status, 200);
    const swarmBody = await swarmRes.json();
    assert.ok(swarmBody.data.plan.orderIds.length >= 2);
  } finally {
    await new Promise((resolve) => serverlessHttp.close(resolve));
  }
});
