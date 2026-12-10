const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload.success === false) {
    throw new Error(payload.error || `Request failed (${res.status})`);
  }
  return payload;
}

export const api = {
  // Dashboard & Demo
  getDashboardStats: () => request('/dashboard/stats'),
  loadDemoScenario: () => request('/demo/load', { method: 'POST' }),
  getSystemStatus: () => request('/system/status'),
  getHealth: () => request('/health'),

  // Disasters
  getDisasters: () => request('/disasters'),
  createDisaster: (data) => request('/disasters', { method: 'POST', body: JSON.stringify(data) }),
  updateDisaster: (id, data) =>
    request(`/disasters/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteDisaster: (id) =>
    request(`/disasters/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Weather
  getWeather: () => request('/weather'),
  getWeatherByLocation: (loc) => request(`/weather/${encodeURIComponent(loc)}`),

  // Inventory
  getInventory: () => request('/inventory'),
  createInventoryItem: (data) =>
    request('/inventory', { method: 'POST', body: JSON.stringify(data) }),
  updateInventoryItem: (id, data) =>
    request(`/inventory/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Vehicles
  getVehicles: () => request('/vehicles'),
  createVehicle: (data) => request('/vehicles', { method: 'POST', body: JSON.stringify(data) }),
  updateVehicle: (id, data) =>
    request(`/vehicles/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Routes
  getRouteNetwork: () => request('/routes/network'),
  optimizeRoute: (data) =>
    request('/routes/optimize', { method: 'POST', body: JSON.stringify(data) }),

  // Agents
  getAgents: () => request('/agents'),
  runAgent: (agentName) =>
    request(`/agents/${encodeURIComponent(agentName)}/run`, { method: 'POST' }),
  runAllAgents: () => request('/agents/run-all', { method: 'POST' }),

  // Relief Operations
  getReliefOrders: () => request('/relief-orders'),
  createReliefOrder: (data) =>
    request('/relief-orders', { method: 'POST', body: JSON.stringify(data) }),
  approveReliefOrder: (id) =>
    request(`/relief-orders/${encodeURIComponent(id)}/approve`, { method: 'POST' }),
  rejectReliefOrder: (id, reason) =>
    request(`/relief-orders/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  updateReliefOrderStatus: (id, status) =>
    request(`/relief-orders/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
};
