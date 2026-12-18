const BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, '');

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  const response = await fetch(`${BASE_URL}${endpoint}`, { ...options, headers });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const detail = payload.detail;
    const message = Array.isArray(detail)
      ? detail.map((item) => `${item.loc?.slice(-1)[0] || 'Field'}: ${item.msg}`).join('. ')
      : detail || `Request failed (${response.status})`;
    throw new Error(message);
  }
  if (response.status === 204) return null;
  return response.json();
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const identityApi = {
  register: (data) => apiRequest('/auth/register', json('POST', data)),
  login: (data) => apiRequest('/auth/login', json('POST', data)),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
  getMe: () => apiRequest('/auth/me'),
  updateMe: (data) => apiRequest('/auth/me', json('PATCH', data)),
  changePassword: (data) => apiRequest('/auth/change-password', json('POST', data)),
  listCategories: () => apiRequest('/categories'),
  getCategory: (id) => apiRequest(`/categories/${id}`),
  listUsers: (search = '', offset = 0, limit = 100) => {
    const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
    if (search.trim()) params.set('search', search.trim());
    return apiRequest(`/admin/users?${params}`);
  },
  getUser: (id) => apiRequest(`/admin/users/${id}`),
  updateUserRole: (id, role) => apiRequest(`/admin/users/${id}/role`, json('PATCH', { role })),
  updateUserStatus: (id, is_active) => apiRequest(`/admin/users/${id}/status`, json('PATCH', { is_active })),
  getReportSummary: () => apiRequest('/admin/reports/summary'),
  createCategory: (name) => apiRequest('/admin/categories', json('POST', { name })),
  updateCategory: (id, name) => apiRequest(`/admin/categories/${id}`, json('PATCH', { name })),
  deleteCategory: (id) => apiRequest(`/admin/categories/${id}`, { method: 'DELETE' }),
  listSettings: () => apiRequest('/admin/settings'),
  createSetting: (key, value) => apiRequest('/admin/settings', json('POST', { key, value })),
  updateSetting: (key, value) => apiRequest(`/admin/settings/${encodeURIComponent(key)}`, json('PATCH', { value })),
  deleteSetting: (key) => apiRequest(`/admin/settings/${encodeURIComponent(key)}`, { method: 'DELETE' }),
};