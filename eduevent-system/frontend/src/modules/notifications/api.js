const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, '');

// Keep the HTTP status so the feed can distinguish expired sessions from missing alerts.
async function request(token, method, path) {
  const response = await fetch(`${baseUrl}/notifications${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
  }
  return response;
}

/**
 * Fetch published alerts for the verified participant without marking them read.
 * @param {string} token Identity access token without the Bearer prefix.
 * @param {boolean} unreadOnly Exclude alerts already marked as read.
 * @returns {Promise<Array<{id: number|string, message: string, isRead: boolean, createdAt: string}>>}
 */
export async function getHistory(token, unreadOnly) {
  const response = await request(token, 'GET', `/history?unreadOnly=${Boolean(unreadOnly)}`);
  // PostgreSQL BIGINT can exceed JavaScript's safe integer range. Never PATCH a rounded ID.
  const items = JSON.parse(await response.text(), (key, value, context) => {
    if (key !== 'id' || typeof value !== 'number' || Number.isSafeInteger(value)) return value;
    if (!context?.source) throw new RangeError('Unsafe notification ID');
    return context.source;
  });
  if (!Array.isArray(items)) throw new TypeError('Expected notification history');
  return items;
}

/**
 * Mark an owned notification as read. Repeated calls succeed without another update.
 * @param {string} token Identity access token without the Bearer prefix.
 * @param {number|string} id Exact notification ID returned by getHistory.
 * @returns {Promise<void>} Resolves on HTTP 204. Rejections include the HTTP status.
 */
export async function markRead(token, id) {
  await request(token, 'PATCH', `/${encodeURIComponent(id)}/read`);
}
