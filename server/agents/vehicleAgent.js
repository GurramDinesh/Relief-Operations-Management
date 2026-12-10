/**
 * AGENT 4: VEHICLE MANAGEMENT AGENT
 * Monitors vehicle fleet availability & capacity, prevents double-assignment
 * or capacity overflow, and matches flood-capable vehicles to high-risk zones.
 */
export async function runVehicleAgent({
  vehicles = [],
  supplyOutput = null,
  weatherOutput = null,
} = {}) {
  const startedAt = new Date().toISOString();
  const allocations = supplyOutput?.allocations || [];
  const weatherByLoc = new Map(
    (weatherOutput?.locationReports || []).map((r) => [r.location, r])
  );

  const availablePool = vehicles
    .filter((v) => v.status === 'Available' && !v.assignedOrderId)
    .map((v) => ({ ...v }));

  const usedVehicleIds = new Set();
  const assignments = [];
  const unassignedAllocations = [];
  const warnings = [];

  const unavailableCount = vehicles.filter((v) => v.status !== 'Available').length;
  if (unavailableCount > 0) {
    warnings.push(
      `${unavailableCount} fleet vehicle(s) excluded from dispatch (Unavailable, Assigned, or In Transit).`
    );
  }

  for (const alloc of allocations) {
    if (alloc.totalAllocatedUnits <= 0) {
      unassignedAllocations.push({
        disasterId: alloc.disasterId,
        affectedArea: alloc.affectedArea,
        reason: 'Zero supply units allocated.',
      });
      continue;
    }

    const destWeather = weatherByLoc.get(alloc.affectedArea);
    const requiresFloodCapable =
      destWeather?.floodRisk === 'Severe' || destWeather?.floodRisk === 'High';

    const candidates = availablePool.filter((v) => !usedVehicleIds.has(v.id));
    if (candidates.length === 0) {
      unassignedAllocations.push({
        disasterId: alloc.disasterId,
        affectedArea: alloc.affectedArea,
        reason: 'No available vehicles left in fleet pool.',
      });
      warnings.push(
        `No available vehicle remaining for ${alloc.affectedArea} (${alloc.priority} priority).`
      );
      continue;
    }

    // Score candidates: prefer flood-capable for flood risk, sufficient capacity, and matching priority
    candidates.sort((a, b) => {
      const aFloodMatch = requiresFloodCapable ? (a.floodCapable ? 1000 : 0) : 0;
      const bFloodMatch = requiresFloodCapable ? (b.floodCapable ? 1000 : 0) : 0;
      const aFits = a.capacity >= alloc.totalAllocatedUnits ? 500 : 0;
      const bFits = b.capacity >= alloc.totalAllocatedUnits ? 500 : 0;
      const scoreA = aFloodMatch + aFits + a.capacity;
      const scoreB = bFloodMatch + bFits + b.capacity;
      return scoreB - scoreA;
    });

    const selected = candidates[0];
    usedVehicleIds.add(selected.id);

    // Strictly enforce vehicle capacity — never exceed selected.capacity
    let manifestItems = alloc.allocatedItems.map((i) => ({ ...i }));
    let loadedUnits = alloc.totalAllocatedUnits;
    let capacityCapped = false;

    if (loadedUnits > selected.capacity) {
      capacityCapped = true;
      const scale = selected.capacity / loadedUnits;
      let runningTotal = 0;
      manifestItems = manifestItems.map((item) => {
        const cappedQty = Math.max(0, Math.floor(item.allocatedQty * scale));
        runningTotal += cappedQty;
        return { ...item, allocatedQty: cappedQty };
      }).filter((item) => item.allocatedQty > 0);

      // Fill any remainder 1-by-1 up to vehicle capacity without exceeding allocatedQty
      let idx = 0;
      while (runningTotal < selected.capacity && idx < alloc.allocatedItems.length) {
        const orig = alloc.allocatedItems[idx];
        const existing = manifestItems.find((m) => m.itemId === orig.itemId);
        if (existing && existing.allocatedQty < orig.allocatedQty) {
          existing.allocatedQty += 1;
          runningTotal += 1;
        }
        idx += 1;
      }

      loadedUnits = runningTotal;
      warnings.push(
        `Shipment to ${alloc.affectedArea} capped at ${loadedUnits}/${alloc.totalAllocatedUnits} units to respect ${selected.name} max capacity (${selected.capacity} units).`
      );
    }

    if (requiresFloodCapable && !selected.floodCapable) {
      warnings.push(
        `${selected.name} assigned to ${alloc.affectedArea} is not flood-rated; route safety restrictions apply.`
      );
    }

    assignments.push({
      disasterId: alloc.disasterId,
      incidentTitle: alloc.incidentTitle,
      priority: alloc.priority,
      origin: selected.currentLocation,
      destination: alloc.affectedArea,
      vehicleId: selected.id,
      vehicleName: selected.name,
      vehicleType: selected.vehicleType,
      floodCapable: Boolean(selected.floodCapable),
      vehicleCapacity: selected.capacity,
      assignedUnits: loadedUnits,
      utilizationPct: Math.round((loadedUnits / selected.capacity) * 100),
      capacityCapped,
      cargoManifest: manifestItems,
    });
  }

  return {
    agentId: 'vehicle',
    agentName: 'Vehicle Management Agent',
    status: 'Completed',
    executedAt: startedAt,
    aiEngine: 'Deterministic Fleet Scheduler',
    fleetSummary: {
      totalVehicles: vehicles.length,
      availableBeforePlan: availablePool.length,
      assignedInPlan: assignments.length,
      unavailableVehicles: unavailableCount,
    },
    assignments,
    unassignedAllocations,
    warnings,
  };
}
