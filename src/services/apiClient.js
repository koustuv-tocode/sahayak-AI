const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

function getRetailerIdHeader() {
  try {
    const saved = localStorage.getItem('retailmind_user');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed?.id) return parsed.id;
    }
  } catch {
    // Ignore storage error
  }
  return 'demo-retailer-01';
}

async function request(path, options = {}) {
  const token = localStorage.getItem('retailmind_token');
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    'x-retailer-id': getRetailerIdHeader(),
    ...options.headers,
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 10000);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || data.message || `Request failed (${res.status})`);
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export const apiClient = {
  getHealth: () => request('/health', { timeoutMs: 2500 }),
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getUploads: () => request('/uploads'),
  getUploadById: (id) => request(`/uploads/${id}`),
  previewSpreadsheet: (file) => {
    const form = new FormData();
    form.append('file', file);
    return request('/uploads/preview', { method: 'POST', body: form });
  },
  uploadSpreadsheet: (file, storeName, columnMapping = null) => {
    const form = new FormData();
    form.append('file', file);
    if (storeName) form.append('storeName', storeName);
    if (columnMapping) form.append('columnMapping', JSON.stringify(columnMapping));
    return request('/uploads', { method: 'POST', body: form, timeoutMs: 20000 });
  },
  remapDataset: (id, columnMapping, storeName) =>
    request(`/uploads/${id}/mapping`, {
      method: 'PATCH',
      body: JSON.stringify({ columnMapping, storeName }),
    }),
  reanalyseDataset: (id, filters = {}) =>
    request(`/uploads/${id}/reanalyse`, {
      method: 'POST',
      body: JSON.stringify({ filters }),
    }),
  deleteUpload: (id) => request(`/uploads/${id}`, { method: 'DELETE' }),
  analyzeRecords: (payload) =>
    request('/analytics/analyze', { method: 'POST', body: JSON.stringify(payload) }),
  chatWithAi: (payload) =>
    request('/ai/chat', { method: 'POST', body: JSON.stringify(payload), timeoutMs: 15000 }),
  getAiInsights: (datasetContext) =>
    request('/ai/insights', {
      method: 'POST',
      body: JSON.stringify({ datasetContext }),
      timeoutMs: 15000,
    }),
};
