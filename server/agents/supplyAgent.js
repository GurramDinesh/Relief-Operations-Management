/**
 * AGENT 3: SUPPLY MANAGEMENT AGENT
 * Monitors inventory, identifies shortages, calculates requirements,
 * and allocates available stock prioritizing critical zones without exceeding stock.
 */
export async function runSupplyAgent({ inventory = [], disasterOutput = null } = {}) {
  const startedAt = new Date().toISOString();
  const assessments = disasterOutput?.assessments || [];

  // Track running available stock across priority allocations so total allocated never exceeds stock
  const remainingById = new Map();
  const itemById = new Map();

  for (const item of inventory) {
    const available = Math.max(0, Number(item.totalStock || 0) - Number(item.reservedStock || 0));
    remainingById.set(item.id, available);
    itemById.set(item.id, item);
  }

  const allocations = [];
  const shortages = [];
  const warnings = [];

  for (const incident of assessments) {
    const reqs = incident.supplyRequirements || {};
    const allocatedItems = [];
    let totalRequestedUnits = 0;
    let totalAllocatedUnits = 0;

    for (const [itemId, requestedQtyRaw] of Object.entries(reqs)) {
      const requestedQty = Math.max(0, Math.round(Number(requestedQtyRaw) || 0));
      if (requestedQty === 0) continue;

      const invItem = itemById.get(itemId);
      const currentAvailable = remainingById.get(itemId) || 0;
      totalRequestedUnits += requestedQty;

      if (!invItem || currentAvailable <= 0) {
        shortages.push({
          disasterId: incident.disasterId,
          affectedArea: incident.affectedArea,
          priority: incident.severity,
          itemId,
          itemName: invItem?.name || itemId,
          requestedQty,
          allocatedQty: 0,
          shortfallQty: requestedQty,
        });
        continue;
      }

      const allocatedQty = Math.min(requestedQty, currentAvailable);
      remainingById.set(itemId, currentAvailable - allocatedQty);
      totalAllocatedUnits += allocatedQty;

      allocatedItems.push({
        itemId,
        name: invItem.name,
        category: invItem.category,
        unit: invItem.unit,
        depotLocation: invItem.location || 'Metro Central Depot',
        requestedQty,
        allocatedQty,
      });

      if (allocatedQty < requestedQty) {
        shortages.push({
          disasterId: incident.disasterId,
          affectedArea: incident.affectedArea,
          priority: incident.severity,
          itemId,
          itemName: invItem.name,
          requestedQty,
          allocatedQty,
          shortfallQty: requestedQty - allocatedQty,
        });
      }
    }

    const fulfillmentPct =
      totalRequestedUnits > 0 ? Math.round((totalAllocatedUnits / totalRequestedUnits) * 100) : 100;

    allocations.push({
      disasterId: incident.disasterId,
      incidentTitle: incident.title,
      affectedArea: incident.affectedArea,
      priority: incident.severity,
      urgency: incident.urgency,
      allocatedItems,
      totalRequestedUnits,
      totalAllocatedUnits,
      fulfillmentPct,
    });
  }

  const lowStockAlerts = inventory
    .map((item) => {
      const currentAvailable = Math.max(0, item.totalStock - item.reservedStock);
      const projectedRemaining = remainingById.get(item.id) ?? currentAvailable;
      return {
        itemId: item.id,
        name: item.name,
        currentAvailable,
        projectedRemaining,
        minThreshold: item.minThreshold,
        isLowNow: currentAvailable <= item.minThreshold,
        isLowAfterPlan: projectedRemaining <= item.minThreshold,
      };
    })
    .filter((a) => a.isLowNow || a.isLowAfterPlan);

  if (shortages.length > 0) {
    warnings.push(
      `Detected ${shortages.length} supply shortage(s) across active zones; critical incidents prioritized first.`
    );
  }
  if (lowStockAlerts.length > 0) {
    warnings.push(
      `${lowStockAlerts.length} inventory item(s) are at or below minimum safety threshold.`
    );
  }

  const inventorySummary = inventory.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    totalStock: item.totalStock,
    reservedStock: item.reservedStock,
    availableStock: Math.max(0, item.totalStock - item.reservedStock),
    projectedRemainingAfterPlan: remainingById.get(item.id) ?? 0,
    unit: item.unit,
  }));

  return {
    agentId: 'supply',
    agentName: 'Supply Management Agent',
    status: 'Completed',
    executedAt: startedAt,
    aiEngine: 'Deterministic Allocation Engine',
    allocations,
    shortages,
    lowStockAlerts,
    inventorySummary,
    warnings,
  };
}
