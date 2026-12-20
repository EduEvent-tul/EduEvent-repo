import { apiRequest } from '../../api/client';

export class ApiError extends Error {
  constructor(message, status, detail) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export function formatDetail(detail) {
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const field = (d.loc || []).filter((part) => part !== 'body').join('.');
        return field ? `${field}: ${d.msg}` : d.msg;
      })
      .join('; ');
  }
  return typeof detail === 'string' ? detail : '';
}

async function request(path, options = {}) {
  try {
    return await apiRequest(path, options);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const status = err?.status ?? 0;
    const detail = err?.detail;
    throw new ApiError(
      formatDetail(detail) || err?.message || `Request failed (HTTP ${status})`,
      status,
      detail,
    );
  }
}

export const listEvents = () => request('/events/');
export const listCategories = () => request('/categories');
export const getEvent = (id) => request(`/events/${id}`);
export const createEvent = (data) =>
  request('/events/', { method: 'POST', body: JSON.stringify(data) });
export const updateEvent = (id, data) =>
  request(`/events/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteEvent = (id) => request(`/events/${id}`, { method: 'DELETE' });
export const publishEvent = (id) =>
  request(`/events/${id}/publish`, { method: 'POST' });
export const archiveEvent = (id) =>
  request(`/events/${id}/archive`, { method: 'POST' });