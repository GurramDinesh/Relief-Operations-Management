import dataStore from '../services/dataStore.js';
import { validateDisasterInput } from '../middleware/validation.js';

export function listDisasters(_req, res) {
  res.json({
    success: true,
    data: dataStore.state.disasters,
  });
}

export function getDisasterById(req, res) {
  const item = dataStore.state.disasters.find((d) => d.id === req.params.id);
  if (!item) {
    return res.status(404).json({ success: false, error: 'Disaster report not found.' });
  }
  return res.json({ success: true, data: item });
}

export function createDisaster(req, res) {
  const validation = validateDisasterInput(req.body, false);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      error: validation.errors.join(' '),
      details: validation.errors,
    });
  }

  const now = new Date().toISOString();
  const newDisaster = {
    id: `DIS-${Math.floor(100 + Math.random() * 900)}-${Date.now().toString().slice(-3)}`,
    ...validation.data,
    reportedAt: now,
    updatedAt: now,
  };

  dataStore.state.disasters.unshift(newDisaster);
  dataStore.persistDoc('rescuenet_disasters', newDisaster.id, newDisaster);
  dataStore.addLog({
    category: 'DISASTER',
    actor: 'Emergency Manager',
    message: `New ${newDisaster.severity} ${newDisaster.disasterType} reported in ${newDisaster.affectedArea}: "${newDisaster.title}"`,
    severity: newDisaster.severity === 'Critical' ? 'critical' : 'warning',
  });

  return res.status(201).json({ success: true, data: newDisaster });
}

export function updateDisaster(req, res) {
  const idx = dataStore.state.disasters.findIndex((d) => d.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Disaster report not found.' });
  }

  const validation = validateDisasterInput(req.body, true);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      error: validation.errors.join(' '),
      details: validation.errors,
    });
  }

  const updated = {
    ...dataStore.state.disasters[idx],
    ...validation.data,
    updatedAt: new Date().toISOString(),
  };

  dataStore.state.disasters[idx] = updated;
  dataStore.persistDoc('rescuenet_disasters', updated.id, updated);
  dataStore.addLog({
    category: 'DISASTER',
    actor: 'Emergency Manager',
    message: `Updated incident ${updated.id} (${updated.title}) — Status: ${updated.status}, Severity: ${updated.severity}.`,
    severity: 'info',
  });

  return res.json({ success: true, data: updated });
}

export function deleteDisaster(req, res) {
  const idx = dataStore.state.disasters.findIndex((d) => d.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Disaster report not found.' });
  }

  const target = dataStore.state.disasters[idx];
  const activeLinkedOrder = dataStore.state.reliefOrders.find(
    (o) =>
      o.disasterId === target.id &&
      ['Approved', 'Assigned', 'In Transit'].includes(o.status)
  );
  if (activeLinkedOrder) {
    return res.status(409).json({
      success: false,
      error: `Cannot delete disaster ${target.id} while relief order ${activeLinkedOrder.id} is "${activeLinkedOrder.status}".`,
    });
  }

  const [removed] = dataStore.state.disasters.splice(idx, 1);
  dataStore.deleteDoc('rescuenet_disasters', removed.id);
  dataStore.addLog({
    category: 'DISASTER',
    actor: 'Emergency Manager',
    message: `Removed disaster report ${removed.id} (${removed.title}).`,
    severity: 'info',
  });

  return res.json({ success: true, data: removed });
}
