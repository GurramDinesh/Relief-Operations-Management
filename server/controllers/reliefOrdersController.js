import dataStore from '../services/dataStore.js';
import { validateOrderStatus, sanitizeString } from '../middleware/validation.js';
import { optimizeSingleRoute } from '../agents/routeAgent.js';
import { evaluateWeatherTelemetry } from '../agents/weatherAgent.js';

class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

function getAggregatedSupplyRequirements(supplies) {
  if (!Array.isArray(supplies) || supplies.length === 0) {
    throw new HttpError(400, 'Relief order must contain at least one supply item.');
  }

  const byItemId = new Map();
  let totalUnits = 0;

  for (const s of supplies) {
    const qty = Math.round(Number(s.allocatedQty ?? s.quantity ?? 0));
    if (!s.itemId || !Number.isFinite(qty) || qty <= 0) {
      throw new HttpError(
        400,
        `Invalid supply allocation entry for ${s.name || s.itemId || 'unknown item'}.`
      );
    }
    byItemId.set(s.itemId, (byItemId.get(s.itemId) || 0) + qty);
    totalUnits += qty;
  }

  return { byItemId, totalUnits };
}

function releaseOrderReservations(workingState, order, now) {
  const holdsResources =
    Boolean(order.resourcesReserved) ||
    ['Approved', 'Assigned', 'In Transit'].includes(order.status);

  if (holdsResources) {
    for (const s of order.supplies || []) {
      const qty = Math.round(Number(s.allocatedQty ?? s.quantity ?? 0));
      const invItem = workingState.inventory.find((i) => i.id === s.itemId);
      if (invItem && qty > 0) {
        invItem.reservedStock = Math.max(0, Number(invItem.reservedStock || 0) - qty);
        invItem.updatedAt = now;
      }
    }
    order.resourcesReserved = false;
  }

  const vehicle = workingState.vehicles.find(
    (v) => v.id === order.vehicleId || v.assignedOrderId === order.id
  );
  if (vehicle && vehicle.assignedOrderId === order.id) {
    vehicle.status = 'Available';
    vehicle.assignedOrderId = null;
    vehicle.assignedDestination = null;
    vehicle.deliveryStatus = 'Idle';
    vehicle.updatedAt = now;
  }

  if (order.disasterId) {
    const hasOtherActiveOrders = workingState.reliefOrders.some(
      (o) =>
        o.id !== order.id &&
        o.disasterId === order.disasterId &&
        ['Approved', 'Assigned', 'In Transit'].includes(o.status)
    );
    if (!hasOtherActiveOrders) {
      const disaster = workingState.disasters.find((d) => d.id === order.disasterId);
      if (disaster && disaster.status === 'Responding') {
        disaster.status = 'Assessed';
        disaster.updatedAt = now;
      }
    }
  }
}

export function listReliefOrders(_req, res) {
  res.json({
    success: true,
    data: dataStore.state.reliefOrders,
    plans: dataStore.state.reliefPlans,
  });
}

export async function createReliefOrder(req, res) {
  const { disasterId, destination, vehicleId, supplies, priority = 'High' } = req.body;

  if (!destination || !vehicleId || !Array.isArray(supplies) || supplies.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Destination, vehicleId, and at least one supply item are required.',
    });
  }

  const vehicle = dataStore.state.vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) {
    return res.status(404).json({ success: false, error: 'Selected vehicle not found.' });
  }
  if (vehicle.status !== 'Available' || vehicle.assignedOrderId) {
    return res.status(409).json({
      success: false,
      error: `Vehicle ${vehicle.name} is currently ${vehicle.status} and cannot be assigned.`,
    });
  }

  const activeOrderUsingVehicle = dataStore.state.reliefOrders.find(
    (o) =>
      o.vehicleId === vehicle.id &&
      ['Approved', 'Assigned', 'In Transit'].includes(o.status)
  );
  if (activeOrderUsingVehicle) {
    return res.status(409).json({
      success: false,
      error: `Vehicle ${vehicle.name} is already assigned to order ${activeOrderUsingVehicle.id}.`,
    });
  }

  let totalUnits = 0;
  const normalizedSupplies = [];
  const requestedTotals = new Map();

  for (const s of supplies) {
    const qty = Math.round(Number(s.allocatedQty ?? s.quantity ?? 0));
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ success: false, error: 'Supply quantity must be positive.' });
    }
    const invItem = dataStore.state.inventory.find((i) => i.id === s.itemId);
    if (!invItem) {
      return res.status(404).json({ success: false, error: `Inventory item ${s.itemId} not found.` });
    }
    const cumulativeQty = (requestedTotals.get(invItem.id) || 0) + qty;
    requestedTotals.set(invItem.id, cumulativeQty);

    const available = dataStore.getAvailableStock(invItem);
    if (cumulativeQty > available) {
      return res.status(409).json({
        success: false,
        error: `Insufficient available stock for ${invItem.name}: requested ${cumulativeQty}, available ${available}.`,
      });
    }
    totalUnits += qty;
    normalizedSupplies.push({
      itemId: invItem.id,
      name: invItem.name,
      category: invItem.category,
      unit: invItem.unit,
      requestedQty: qty,
      allocatedQty: qty,
    });
  }

  if (totalUnits > vehicle.capacity) {
    return res.status(400).json({
      success: false,
      error: `Total supply units (${totalUnits}) exceed ${vehicle.name} capacity (${vehicle.capacity}).`,
    });
  }

  const weatherOutput = evaluateWeatherTelemetry({
    weather: dataStore.state.weather,
    disasters: dataStore.state.disasters,
  });
  const routeRes = await optimizeSingleRoute({
    origin: vehicle.currentLocation,
    destination: sanitizeString(destination, 100),
    weatherOutput,
  });

  const now = new Date().toISOString();
  const order = {
    id: `ORD-${Date.now().toString().slice(-6)}`,
    disasterId: disasterId || null,
    incidentTitle: sanitizeString(req.body.incidentTitle || `Manual Dispatch to ${destination}`, 120),
    priority,
    urgency: priority === 'Critical' ? 'Immediate' : 'Urgent',
    origin: vehicle.currentLocation,
    destination: sanitizeString(destination, 100),
    vehicleId: vehicle.id,
    vehicleName: vehicle.name,
    vehicleType: vehicle.vehicleType,
    vehicleCapacity: vehicle.capacity,
    assignedUnits: totalUnits,
    supplies: normalizedSupplies,
    route: {
      pathNodes: routeRes.recommendedRoute.pathNodes,
      roadNames: routeRes.recommendedRoute.roadNames,
      estimatedDistanceKm: routeRes.recommendedRoute.distanceKm,
      estimatedTimeMinutes: routeRes.recommendedRoute.estimatedMinutes,
      routeRisk: routeRes.recommendedRoute.routeRisk,
      hazards: routeRes.recommendedRoute.hazards,
      isSimulated: routeRes.isSimulated,
      source: routeRes.source,
    },
    status: 'Pending',
    approvalStatus: 'Awaiting Approval',
    resourcesReserved: false,
    rationale: 'Manually created relief order awaiting command approval.',
    createdAt: now,
    updatedAt: now,
  };

  dataStore.state.reliefOrders.unshift(order);
  await dataStore.persistDoc('rescuenet_relief_orders', order.id, order);
  dataStore.addLog({
    category: 'OPERATIONS',
    actor: 'Operations Officer',
    message: `Created relief order ${order.id} for ${order.destination} (${order.assignedUnits} units, pending approval).`,
    severity: 'info',
  });

  return res.status(201).json({ success: true, data: order });
}

export async function approveReliefOrder(req, res, next) {
  try {
    const updatedOrder = await dataStore.runTransaction((working) => {
      const order = working.reliefOrders.find((o) => o.id === req.params.id);
      if (!order) {
        throw new HttpError(404, 'Relief order not found.');
      }
      if (order.status !== 'Pending') {
        throw new HttpError(
          409,
          `Order ${order.id} is already "${order.status}" and cannot be approved again.`
        );
      }

      // 1. Validate vehicle availability, exclusivity, and capacity
      const vehicle = working.vehicles.find((v) => v.id === order.vehicleId);
      if (!vehicle) {
        throw new HttpError(404, 'Assigned vehicle no longer exists.');
      }
      if (vehicle.status !== 'Available' || vehicle.assignedOrderId) {
        throw new HttpError(
          409,
          `Cannot approve: vehicle ${vehicle.name} is currently ${vehicle.status}${
            vehicle.assignedOrderId ? ` (assigned to ${vehicle.assignedOrderId})` : ''
          }.`
        );
      }

      const conflictingOrder = working.reliefOrders.find(
        (o) =>
          o.id !== order.id &&
          o.vehicleId === vehicle.id &&
          ['Approved', 'Assigned', 'In Transit'].includes(o.status)
      );
      if (conflictingOrder) {
        throw new HttpError(
          409,
          `Cannot approve: vehicle ${vehicle.name} is already assigned to active order ${conflictingOrder.id}.`
        );
      }

      const { byItemId, totalUnits } = getAggregatedSupplyRequirements(order.supplies);
      if (totalUnits > vehicle.capacity) {
        throw new HttpError(
          400,
          `Cannot approve: assigned units (${totalUnits}) exceed vehicle capacity (${vehicle.capacity}).`
        );
      }

      // 2. Re-validate inventory availability for EVERY supply item before mutating anything
      for (const [itemId, neededQty] of byItemId.entries()) {
        const invItem = working.inventory.find((i) => i.id === itemId);
        if (!invItem) {
          throw new HttpError(404, `Inventory item ${itemId} not found.`);
        }
        const available = Math.max(
          0,
          Number(invItem.totalStock || 0) - Number(invItem.reservedStock || 0)
        );
        if (neededQty > available) {
          throw new HttpError(
            409,
            `Insufficient available stock for ${invItem.name}: needs ${neededQty}, available ${available}.`
          );
        }
      }

      const now = new Date().toISOString();

      // 3. Reserve every allocated supply quantity (reduces available stock, increases reservedStock)
      for (const [itemId, neededQty] of byItemId.entries()) {
        const invItem = working.inventory.find((i) => i.id === itemId);
        invItem.reservedStock = Number(invItem.reservedStock || 0) + neededQty;
        invItem.updatedAt = now;
      }

      // 4. Assign vehicle exclusively to this order
      vehicle.status = 'Assigned';
      vehicle.assignedOrderId = order.id;
      vehicle.assignedDestination = order.destination;
      vehicle.deliveryStatus = 'Assigned';
      vehicle.updatedAt = now;

      // 5. Update order status & reservation marker
      order.assignedUnits = totalUnits;
      order.status = 'Approved';
      order.approvalStatus = 'Approved';
      order.resourcesReserved = true;
      order.approvedAt = now;
      order.updatedAt = now;

      // 6. Update linked disaster status to Responding
      if (order.disasterId) {
        const disaster = working.disasters.find((d) => d.id === order.disasterId);
        if (disaster && disaster.status !== 'Resolved') {
          disaster.status = 'Responding';
          disaster.updatedAt = now;
        }
      }

      // 7. Update linked plan status
      if (order.planId) {
        const plan = working.reliefPlans.find((p) => p.id === order.planId);
        if (plan) {
          plan.status = 'Approved / Active';
        }
      }

      return order;
    });

    dataStore.addLog({
      category: 'OPERATIONS',
      actor: 'Emergency Manager',
      message: `Approved relief order ${updatedOrder.id} → ${updatedOrder.destination}. Reserved ${updatedOrder.assignedUnits} units and assigned ${updatedOrder.vehicleName}.`,
      severity: 'success',
    });

    return res.json({ success: true, data: updatedOrder });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({ success: false, error: err.message });
    }
    return next(err);
  }
}

export async function rejectReliefOrder(req, res, next) {
  try {
    const rejectedOrder = await dataStore.runTransaction((working) => {
      const order = working.reliefOrders.find((o) => o.id === req.params.id);
      if (!order) {
        throw new HttpError(404, 'Relief order not found.');
      }
      if (order.status !== 'Pending') {
        throw new HttpError(
          409,
          `Only Pending orders can be rejected. Current status: ${order.status}.`
        );
      }

      const now = new Date().toISOString();
      // Safety guard: release if any resources were somehow tied to this order
      releaseOrderReservations(working, order, now);

      order.status = 'Rejected';
      order.approvalStatus = 'Rejected';
      order.resourcesReserved = false;
      order.rejectedReason = sanitizeString(
        req.body?.reason || 'Rejected by Emergency Manager',
        200
      );
      order.updatedAt = now;

      return order;
    });

    dataStore.addLog({
      category: 'OPERATIONS',
      actor: 'Emergency Manager',
      message: `Rejected proposed relief order ${rejectedOrder.id} for ${rejectedOrder.destination}. No resources locked.`,
      severity: 'warning',
    });

    return res.json({ success: true, data: rejectedOrder });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({ success: false, error: err.message });
    }
    return next(err);
  }
}

const VALID_TRANSITIONS = {
  Pending: ['Cancelled'],
  Approved: ['Assigned', 'In Transit', 'Delivered', 'Cancelled'],
  Assigned: ['In Transit', 'Delivered', 'Cancelled'],
  'In Transit': ['Delivered', 'Cancelled'],
  Delivered: [],
  Cancelled: [],
  Rejected: [],
};

export async function updateReliefOrderStatus(req, res, next) {
  const nextStatus = req.body?.status;
  if (!validateOrderStatus(nextStatus)) {
    return res.status(400).json({
      success: false,
      error: `Invalid delivery status "${nextStatus}".`,
    });
  }

  try {
    const updatedOrder = await dataStore.runTransaction((working) => {
      const order = working.reliefOrders.find((o) => o.id === req.params.id);
      if (!order) {
        throw new HttpError(404, 'Relief order not found.');
      }

      const allowed = VALID_TRANSITIONS[order.status] || [];
      if (!allowed.includes(nextStatus)) {
        throw new HttpError(
          409,
          `Cannot transition order ${order.id} from "${order.status}" to "${nextStatus}".`
        );
      }

      const now = new Date().toISOString();
      const vehicle = working.vehicles.find((v) => v.id === order.vehicleId);

      if (nextStatus === 'Assigned') {
        if (vehicle) {
          vehicle.status = 'Assigned';
          vehicle.assignedOrderId = order.id;
          vehicle.assignedDestination = order.destination;
          vehicle.deliveryStatus = 'Assigned';
          vehicle.updatedAt = now;
        }
      } else if (nextStatus === 'In Transit') {
        if (vehicle) {
          vehicle.status = 'In Transit';
          vehicle.assignedOrderId = order.id;
          vehicle.assignedDestination = order.destination;
          vehicle.deliveryStatus = 'In Transit';
          vehicle.updatedAt = now;
        }
      } else if (nextStatus === 'Delivered') {
        const { byItemId } = getAggregatedSupplyRequirements(order.supplies);
        for (const [itemId, qty] of byItemId.entries()) {
          const invItem = working.inventory.find((i) => i.id === itemId);
          if (!invItem) {
            throw new HttpError(404, `Inventory item ${itemId} not found during delivery completion.`);
          }
          if (Number(invItem.reservedStock || 0) < qty) {
            throw new HttpError(
              409,
              `Reserved stock mismatch for ${invItem.name}: expected at least ${qty}, found ${invItem.reservedStock}.`
            );
          }
          invItem.reservedStock = Number(invItem.reservedStock) - qty;
          invItem.totalStock = Math.max(0, Number(invItem.totalStock) - qty);
          invItem.distributedStock = Number(invItem.distributedStock || 0) + qty;
          invItem.updatedAt = now;
        }

        if (vehicle && vehicle.assignedOrderId === order.id) {
          vehicle.status = 'Available';
          vehicle.currentLocation = order.destination;
          vehicle.assignedOrderId = null;
          vehicle.assignedDestination = null;
          vehicle.deliveryStatus = 'Idle';
          vehicle.updatedAt = now;
        }
        order.resourcesReserved = false;
        order.deliveredAt = now;
      } else if (nextStatus === 'Cancelled') {
        releaseOrderReservations(working, order, now);
        order.cancelledAt = now;
      }

      order.status = nextStatus;
      order.updatedAt = now;
      return order;
    });

    dataStore.addLog({
      category: 'DELIVERY',
      actor: 'Dispatch Tracker',
      message: `Relief order ${updatedOrder.id} (${updatedOrder.destination}) updated to "${nextStatus}".`,
      severity:
        nextStatus === 'Delivered'
          ? 'success'
          : nextStatus === 'Cancelled'
          ? 'warning'
          : 'info',
    });

    return res.json({ success: true, data: updatedOrder });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({ success: false, error: err.message });
    }
    return next(err);
  }
}
