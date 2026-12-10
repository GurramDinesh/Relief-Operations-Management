const VALID_DISASTER_TYPES = ['Flood', 'Earthquake', 'Cyclone', 'Landslide', 'Fire', 'Storm', 'Other'];
const VALID_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const VALID_DISASTER_STATUSES = ['Reported', 'Assessed', 'Responding', 'Resolved'];
const VALID_VEHICLE_STATUSES = ['Available', 'Assigned', 'In Transit', 'Unavailable'];
const VALID_ORDER_STATUSES = [
  'Pending',
  'Approved',
  'Assigned',
  'In Transit',
  'Delivered',
  'Cancelled',
  'Rejected',
];

export function sanitizeString(val, maxLen = 400) {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\x00-\x1F\x7F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function validateDisasterInput(body, isUpdate = false) {
  const errors = [];
  const data = {};

  if (!isUpdate || body.title !== undefined) {
    const title = sanitizeString(body.title, 120);
    if (!title || title.length < 3) {
      errors.push('Incident title must be at least 3 characters.');
    } else {
      data.title = title;
    }
  }

  if (!isUpdate || body.disasterType !== undefined) {
    if (!VALID_DISASTER_TYPES.includes(body.disasterType)) {
      errors.push(`Disaster type must be one of: ${VALID_DISASTER_TYPES.join(', ')}.`);
    } else {
      data.disasterType = body.disasterType;
    }
  }

  if (!isUpdate || body.affectedArea !== undefined) {
    const area = sanitizeString(body.affectedArea, 100);
    if (!area || area.length < 2) {
      errors.push('Affected location must be at least 2 characters.');
    } else {
      data.affectedArea = area;
    }
  }

  if (!isUpdate || body.severity !== undefined) {
    if (!VALID_SEVERITIES.includes(body.severity)) {
      errors.push(`Severity must be one of: ${VALID_SEVERITIES.join(', ')}.`);
    } else {
      data.severity = body.severity;
    }
  }

  if (body.status !== undefined) {
    if (!VALID_DISASTER_STATUSES.includes(body.status)) {
      errors.push(`Status must be one of: ${VALID_DISASTER_STATUSES.join(', ')}.`);
    } else {
      data.status = body.status;
    }
  } else if (!isUpdate) {
    data.status = 'Reported';
  }

  if (!isUpdate || body.estimatedAffectedPopulation !== undefined) {
    const pop = Number(body.estimatedAffectedPopulation);
    if (!Number.isFinite(pop) || pop < 0 || pop > 50000000) {
      errors.push('Estimated affected population must be a valid non-negative number.');
    } else {
      data.estimatedAffectedPopulation = Math.round(pop);
    }
  }

  if (!isUpdate || body.description !== undefined) {
    const desc = sanitizeString(body.description, 1000);
    if (!desc || desc.length < 10) {
      errors.push('Description must be at least 10 characters.');
    } else {
      data.description = desc;
    }
  }

  return { valid: errors.length === 0, errors, data };
}

export function validateInventoryCreate(body) {
  const errors = [];
  const name = sanitizeString(body.name, 100);
  const category = sanitizeString(body.category || 'General', 50);
  const unit = sanitizeString(body.unit || 'units', 30);
  const location = sanitizeString(body.location || 'Metro Central Depot', 80);
  const totalStock = Number(body.totalStock);
  const minThreshold = Number(body.minThreshold ?? 50);

  if (!name || name.length < 2) errors.push('Item name must be at least 2 characters.');
  if (!Number.isFinite(totalStock) || totalStock < 0) {
    errors.push('Total stock must be a non-negative number.');
  }
  if (!Number.isFinite(minThreshold) || minThreshold < 0) {
    errors.push('Minimum threshold must be a non-negative number.');
  }

  return {
    valid: errors.length === 0,
    errors,
    data: {
      name,
      category,
      unit,
      location,
      totalStock: Math.round(totalStock),
      minThreshold: Math.round(minThreshold),
    },
  };
}

export function validateInventoryUpdate(body, currentItem) {
  const errors = [];
  const data = {};

  if (body.totalStock !== undefined) {
    const totalStock = Number(body.totalStock);
    if (!Number.isFinite(totalStock) || totalStock < 0) {
      errors.push('Total stock cannot be negative.');
    } else if (totalStock < currentItem.reservedStock) {
      errors.push(
        `Total stock (${totalStock}) cannot be less than currently reserved stock (${currentItem.reservedStock}).`
      );
    } else {
      data.totalStock = Math.round(totalStock);
    }
  }

  if (body.adjustDelta !== undefined) {
    const delta = Number(body.adjustDelta);
    if (!Number.isFinite(delta)) {
      errors.push('Stock adjustment delta must be a valid number.');
    } else {
      const nextTotal = currentItem.totalStock + Math.round(delta);
      if (nextTotal < 0) {
        errors.push('Adjustment would result in negative inventory.');
      } else if (nextTotal < currentItem.reservedStock) {
        errors.push(
          `Adjustment would drop total stock below reserved stock (${currentItem.reservedStock}).`
        );
      } else {
        data.totalStock = nextTotal;
      }
    }
  }

  if (body.minThreshold !== undefined) {
    const minThreshold = Number(body.minThreshold);
    if (!Number.isFinite(minThreshold) || minThreshold < 0) {
      errors.push('Minimum threshold must be non-negative.');
    } else {
      data.minThreshold = Math.round(minThreshold);
    }
  }

  if (body.location !== undefined) {
    const loc = sanitizeString(body.location, 80);
    if (loc) data.location = loc;
  }

  return { valid: errors.length === 0, errors, data };
}

export function validateVehicleCreate(body) {
  const errors = [];
  const name = sanitizeString(body.name, 100);
  const vehicleType = sanitizeString(body.vehicleType, 60);
  const currentLocation = sanitizeString(body.currentLocation || 'Metro Central Depot', 80);
  const capacity = Number(body.capacity);
  const status = body.status || 'Available';

  if (!name || name.length < 2) errors.push('Vehicle name must be at least 2 characters.');
  if (!vehicleType || vehicleType.length < 2) errors.push('Vehicle type is required.');
  if (!Number.isFinite(capacity) || capacity <= 0) {
    errors.push('Vehicle capacity must be greater than 0.');
  }
  if (!VALID_VEHICLE_STATUSES.includes(status)) {
    errors.push(`Status must be one of: ${VALID_VEHICLE_STATUSES.join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    data: {
      name,
      vehicleType,
      currentLocation,
      capacity: Math.round(capacity),
      capacityUnit: sanitizeString(body.capacityUnit || 'units', 20),
      status,
      floodCapable: Boolean(body.floodCapable),
    },
  };
}

export function validateVehicleUpdate(body) {
  const errors = [];
  const data = {};

  if (body.status !== undefined) {
    if (!VALID_VEHICLE_STATUSES.includes(body.status)) {
      errors.push(`Status must be one of: ${VALID_VEHICLE_STATUSES.join(', ')}.`);
    } else {
      data.status = body.status;
    }
  }
  if (body.currentLocation !== undefined) {
    const loc = sanitizeString(body.currentLocation, 80);
    if (!loc) errors.push('Current location cannot be empty.');
    else data.currentLocation = loc;
  }
  if (body.capacity !== undefined) {
    const cap = Number(body.capacity);
    if (!Number.isFinite(cap) || cap <= 0) errors.push('Capacity must be greater than 0.');
    else data.capacity = Math.round(cap);
  }
  if (body.floodCapable !== undefined) {
    data.floodCapable = Boolean(body.floodCapable);
  }

  return { valid: errors.length === 0, errors, data };
}

export function validateRouteRequest(body) {
  const errors = [];
  const origin = sanitizeString(body.origin, 100);
  const destination = sanitizeString(body.destination, 100);

  if (!origin) errors.push('Origin location is required.');
  if (!destination) errors.push('Destination location is required.');
  if (origin && destination && origin === destination) {
    errors.push('Origin and destination must be different locations.');
  }

  return { valid: errors.length === 0, errors, data: { origin, destination } };
}

export function validateOrderStatus(status) {
  return VALID_ORDER_STATUSES.includes(status);
}
