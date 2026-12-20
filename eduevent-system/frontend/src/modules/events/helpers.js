export const STATUS_LABELS = { draft: 'Draft', published: 'Published', archived: 'Archived' };

export function currentUserId(user) {
  return user?.id ?? user?.user_id ?? null;
}

export function isOrganizerRole(user) {
  return String(user?.role || '').toLowerCase() === 'organizer';
}

export function canManage(user, event) {
  if (!isOrganizerRole(user)) return false;
  const uid = currentUserId(user);
  return uid == null || Number(uid) === Number(event.organizer_id);
}

export function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export const toInputValue = (value) => (value ? value.slice(0, 16) : '');
export const toApiValue = (value) => (value.length === 16 ? `${value}:00` : value);
