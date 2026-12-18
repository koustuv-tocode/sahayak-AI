const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

function getActiveRetailerHeader() {
  try {
    const rid = localStorage.getItem('retailmind_active_retailer');
    if (rid && rid !== 'ALL') return rid;
  } catch {
    // Ignore storage error
  }
  return '';
}

async function request(path, options = {}) {
  const token = localStorage.getItem('retailmind_token');
  const activeRetailerId = getActiveRetailerHeader();
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(activeRetailerId && token ? { 'x-retailer-id': activeRetailerId } : {}),
    ...options.headers,
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 15000);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    if (options.rawResponse) {
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${res.status})`);
      }
      return res;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (
        res.status === 401 &&
        token &&
        (data.code === 'TOKEN_EXPIRED' || data.code === 'UNAUTHORIZED')
      ) {
        window.dispatchEvent(new CustomEvent('retailmind:auth-expired', { detail: data.error }));
      }
      const err = new Error(data.error || data.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = data.code || null;
      err.data = data;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export const apiClient = {
  getBaseUrl: () => API_BASE,
  getHealth: () => request('/health', { timeoutMs: 3000 }),

  // Authentication
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  getMe: () => request('/auth/me'),
  updateMe: (payload) =>
    request('/auth/me', { method: 'PATCH', body: JSON.stringify(payload) }),

  // Retailers (multi-store)
  getRetailers: () => request('/retailers'),
  createRetailer: (payload) =>
    request('/retailers', { method: 'POST', body: JSON.stringify(payload) }),
  updateRetailer: (id, payload) =>
    request(`/retailers/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteRetailer: (id) => request(`/retailers/${id}`, { method: 'DELETE' }),

  // Datasets / Uploads
  getUploads: (retailerId = null) =>
    request(retailerId && retailerId !== 'ALL' ? `/uploads?retailerId=${encodeURIComponent(retailerId)}` : '/uploads'),
  getUploadById: (id) => request(`/uploads/${id}`),
  previewSpreadsheet: (file) => {
    const form = new FormData();
    form.append('file', file);
    return request('/uploads/preview', { method: 'POST', body: form });
  },
  uploadSpreadsheet: (file, storeName, columnMapping = null, retailerId = null, allowDuplicate = false) => {
    const form = new FormData();
    form.append('file', file);
    if (storeName) form.append('storeName', storeName);
    if (retailerId && retailerId !== 'ALL') form.append('retailerId', retailerId);
    if (columnMapping) form.append('columnMapping', JSON.stringify(columnMapping));
    if (allowDuplicate) form.append('allowDuplicate', 'true');
    return request('/uploads', { method: 'POST', body: form, timeoutMs: 30000 });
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

  // Analytics
  getAnalyticsSummary: (datasetId = null) =>
    request(datasetId && datasetId !== 'ALL' ? `/analytics/summary?datasetId=${encodeURIComponent(datasetId)}` : '/analytics/summary'),
  getDashboardAnalytics: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v && v !== 'ALL')).toString();
    return request(`/analytics/dashboard${qs ? `?${qs}` : ''}`);
  },
  compareStores: (retailerIds = [], filters = {}) =>
    request('/analytics/compare-stores', {
      method: 'POST',
      body: JSON.stringify({ retailerIds, filters }),
    }),
  getPriceComparison: (comparableOnly = true) =>
    request(`/analytics/price-comparison?comparableOnly=${comparableOnly}`),
  analyzeRecords: (payload) =>
    request('/analytics/analyze', { method: 'POST', body: JSON.stringify(payload) }),

  // AI Assistant & History
  getAiStatus: () => request('/ai/status'),
  chatWithAi: (payload) =>
    request('/ai/chat', { method: 'POST', body: JSON.stringify(payload), timeoutMs: 25000 }),
  getAiInsights: (datasetContext, options = {}) =>
    request('/ai/insights', {
      method: 'POST',
      body: JSON.stringify({ datasetContext, ...options }),
      timeoutMs: 25000,
    }),
  getChatHistory: (retailerId = null) =>
    request(retailerId && retailerId !== 'ALL' ? `/ai/history?retailerId=${encodeURIComponent(retailerId)}` : '/ai/history'),
  deleteChatHistory: (conversationId) =>
    request(`/ai/history/${encodeURIComponent(conversationId)}`, { method: 'DELETE' }),

  // Reports
  downloadExcelReport: async (payload) => {
    const res = await request('/reports/excel', {
      method: 'POST',
      body: JSON.stringify(payload),
      rawResponse: true,
      timeoutMs: 30000,
    });
    return res.blob();
  },
  downloadPdfReport: async (payload) => {
    const res = await request('/reports/pdf', {
      method: 'POST',
      body: JSON.stringify(payload),
      rawResponse: true,
      timeoutMs: 30000,
    });
    return res.blob();
  },
};
