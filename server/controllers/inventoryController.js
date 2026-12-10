import dataStore from '../services/dataStore.js';
import {
  validateInventoryCreate,
  validateInventoryUpdate,
} from '../middleware/validation.js';

function enrichInventoryItem(item) {
  const availableStock = dataStore.getAvailableStock(item);
  return {
    ...item,
    availableStock,
    isLowStock: availableStock <= item.minThreshold,
  };
}

export function listInventory(_req, res) {
  const items = dataStore.state.inventory.map(enrichInventoryItem);
  res.json({ success: true, data: items });
}

export function createInventoryItem(req, res) {
  const validation = validateInventoryCreate(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      error: validation.errors.join(' '),
      details: validation.errors,
    });
  }

  const now = new Date().toISOString();
  const item = {
    id: `INV-${Date.now().toString().slice(-5)}`,
    ...validation.data,
    reservedStock: 0,
    distributedStock: 0,
    updatedAt: now,
  };

  dataStore.state.inventory.push(item);
  dataStore.persistDoc('rescuenet_inventory', item.id, item);
  dataStore.addLog({
    category: 'INVENTORY',
    actor: 'Supply Officer',
    message: `Added ${item.totalStock} ${item.unit} of ${item.name} at ${item.location}.`,
    severity: 'info',
  });

  return res.status(201).json({ success: true, data: enrichInventoryItem(item) });
}

export function updateInventoryItem(req, res) {
  const idx = dataStore.state.inventory.findIndex((i) => i.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Inventory item not found.' });
  }

  const current = dataStore.state.inventory[idx];
  const validation = validateInventoryUpdate(req.body, current);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      error: validation.errors.join(' '),
      details: validation.errors,
    });
  }

  const updated = {
    ...current,
    ...validation.data,
    updatedAt: new Date().toISOString(),
  };

  dataStore.state.inventory[idx] = updated;
  dataStore.persistDoc('rescuenet_inventory', updated.id, updated);
  dataStore.addLog({
    category: 'INVENTORY',
    actor: 'Supply Officer',
    message: `Updated stock for ${updated.name}: total ${updated.totalStock} ${updated.unit} (${dataStore.getAvailableStock(updated)} available).`,
    severity: 'info',
  });

  return res.json({ success: true, data: enrichInventoryItem(updated) });
}
