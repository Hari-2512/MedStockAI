const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export const api = {
  getDashboard: () => request('/dashboard'),
  addInventory: (payload) =>
    request('/inventory', { method: 'POST', body: JSON.stringify(payload) }),
  updateInventory: (inventoryId, payload) =>
    request(`/inventory/${inventoryId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  addMedicine: (payload) =>
    request('/medicines', { method: 'POST', body: JSON.stringify(payload) }),
  approveTransfer: (payload) =>
    request('/transfers/approve', { method: 'POST', body: JSON.stringify(payload) }),
  rejectTransfer: (payload) =>
    request('/transfers/reject', { method: 'POST', body: JSON.stringify(payload) }),
  simulateScenario: (overrides) =>
    request('/simulate', { method: 'POST', body: JSON.stringify({ overrides }) }),
  resetDemoData: () => request('/reset', { method: 'POST' }),
  exportCsvUrl: `${API_BASE}/export/csv`,
};
