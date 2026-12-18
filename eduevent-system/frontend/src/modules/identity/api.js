import { apiRequest } from './api/client';

const send = (method, body) => ({ method, body: JSON.stringify(body) });
const segment = (value) => encodeURIComponent(String(value));

export const identityApi = {
  register: (payload) => apiRequest('/auth/register', send('POST', payload)),
  login: (payload) => apiRequest('/auth/login', send('POST', payload)),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
  getMe: () => apiRequest('/auth/me'),
  updateMe: (payload) => apiRequest('/auth/me', send('PATCH', payload)),
  changePassword: (payload) => apiRequest('/auth/change-password', send('POST', payload)),
  getContext: () => apiRequest('/auth/context'),
  verifyToken: (token) => apiRequest('/auth/verify', send('POST', { token })),

  listCategories: () => apiRequest('/categories'),
  getCategory: (id) => apiRequest(`/categories/${segment(id)}`),
  createCategory: (name) => apiRequest('/admin/categories', send('POST', { name })),
  updateCategory: (id, name) => apiRequest(`/admin/categories/${segment(id)}`, send('PATCH', { name })),
  deleteCategory: (id) => apiRequest(`/admin/categories/${segment(id)}`, { method: 'DELETE' }),

  listUsers: ({ search, offset, limit }) => {
    const params = new URLSearchParams({ offset, limit });
    if (search) params.set('search', search);
    return apiRequest(`/admin/users?${params}`);
  },
  getUser: (id) => apiRequest(`/admin/users/${segment(id)}`),
  changeUserRole: (id, role) => apiRequest(`/admin/users/${segment(id)}/role`, send('PATCH', { role })),
  changeUserStatus: (id, isActive) =>
    apiRequest(`/admin/users/${segment(id)}/status`, send('PATCH', { is_active: isActive })),

  listSettings: () => apiRequest('/admin/settings'),
  createSetting: (key, value) => apiRequest('/admin/settings', send('POST', { key, value })),
  updateSetting: (key, value) => apiRequest(`/admin/settings/${segment(key)}`, send('PATCH', { value })),
  deleteSetting: (key) => apiRequest(`/admin/settings/${segment(key)}`, { method: 'DELETE' }),

  getReportSummary: () => apiRequest('/admin/reports/summary'),
};
