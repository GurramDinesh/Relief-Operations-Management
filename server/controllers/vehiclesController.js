import dataStore from '../services/dataStore.js';
import {
  validateVehicleCreate,
  validateVehicleUpdate,
} from '../middleware/validation.js';

export function listVehicles(_req, res) {
  res.json({ success: true, data: dataStore.state.vehicles });
}

export function createVehicle(req, res) {
  const validation = validateVehicleCreate(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      error: validation.errors.join(' '),
      details: validation.errors,
    });
  }

  const now = new Date().toISOString();
  const vehicle = {
    id: `VEH-${String(dataStore.state.vehicles.length + 1).padStart(2, '0')}-${Date.now().toString().slice(-3)}`,
    ...validation.data,
    assignedOrderId: null,
    assignedDestination: null,
    deliveryStatus: validation.data.status === 'Unavailable' ? 'Maintenance' : 'Idle',
    updatedAt: now,
  };

  dataStore.state.vehicles.push(vehicle);
  dataStore.persistDoc('rescuenet_vehicles', vehicle.id, vehicle);
  dataStore.addLog({
    category: 'FLEET',
    actor: 'Fleet Manager',
    message: `Added vehicle ${vehicle.name} (${vehicle.vehicleType}, capacity ${vehicle.capacity} units) at ${vehicle.currentLocation}.`,
    severity: 'info',
  });

  return res.status(201).json({ success: true, data: vehicle });
}

export function updateVehicle(req, res) {
  const idx = dataStore.state.vehicles.findIndex((v) => v.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Vehicle not found.' });
  }

  const current = dataStore.state.vehicles[idx];
  const validation = validateVehicleUpdate(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      error: validation.errors.join(' '),
      details: validation.errors,
    });
  }

  if (
    !current.assignedOrderId &&
    (validation.data.status === 'Assigned' || validation.data.status === 'In Transit')
  ) {
    return res.status(409).json({
      success: false,
      error: `Cannot manually set vehicle ${current.id} to "${validation.data.status}" without an approved relief order.`,
    });
  }

  // Prevent making an actively assigned/in-transit vehicle Available manually unless unassigned
  if (
    current.assignedOrderId &&
    validation.data.status &&
    validation.data.status !== current.status &&
    (current.status === 'Assigned' || current.status === 'In Transit')
  ) {
    return res.status(409).json({
      success: false,
      error: `Vehicle ${current.id} is actively linked to relief order ${current.assignedOrderId}. Update or cancel the order first.`,
    });
  }

  const updated = {
    ...current,
    ...validation.data,
    deliveryStatus:
      validation.data.status === 'Unavailable'
        ? 'Maintenance'
        : validation.data.status === 'Available'
        ? 'Idle'
        : current.deliveryStatus,
    updatedAt: new Date().toISOString(),
  };

  dataStore.state.vehicles[idx] = updated;
  dataStore.persistDoc('rescuenet_vehicles', updated.id, updated);
  dataStore.addLog({
    category: 'FLEET',
    actor: 'Fleet Manager',
    message: `Updated ${updated.name} (${updated.id}) — Status: ${updated.status}, Location: ${updated.currentLocation}.`,
    severity: 'info',
  });

  return res.json({ success: true, data: updated });
}
