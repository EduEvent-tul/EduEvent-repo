export const ROLES = ['PARTICIPANT', 'ORGANIZER', 'ADMIN'];

const ROLE_LABELS = {
  PARTICIPANT: 'Participant',
  ORGANIZER: 'Organizer',
  ADMIN: 'Administrator',
};

export const roleLabel = (role) => ROLE_LABELS[String(role).toUpperCase()] || String(role);

export const toSessionUser = (user) => ({ ...user, role: String(user.role).toLowerCase() });

export const isAdmin = (user) => String(user?.role || '').toLowerCase() === 'admin';

const AUTH_ERRORS = ['Invalid or expired token', 'Bearer token required'];

export const isAuthError = (error) => AUTH_ERRORS.includes(error?.message);

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error instanceof TypeError) {
    return 'Cannot reach the server. Check your connection and try again.';
  }
  const message = error?.message;
  if (!message || message.includes('[object Object]')) {
    return fallback;
  }
  return message;
}

export function getTokenExpiry(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = part.padEnd(Math.ceil(part.length / 4) * 4, '=');
    const payload = JSON.parse(atob(padded));
    return typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : null;
  } catch {
    return null;
  }
}

const dateTimeFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export const formatDateTime = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dateTimeFormat.format(date);
};

export const getInitials = (user) =>
  `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`.toUpperCase() || '?';

export const fullName = (user) => `${user.first_name} ${user.last_name}`.trim();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SETTING_KEY_PATTERN = /^[a-zA-Z0-9_.-]+$/;

export function validateEmail(value) {
  const email = value.trim();
  if (!email) return 'Enter your email address.';
  if (email.length > 255) return 'Email must be 255 characters or fewer.';
  if (!EMAIL_PATTERN.test(email)) return 'Enter a valid email address.';
  return '';
}

export function validateName(value, label) {
  const name = value.trim();
  if (!name) return `Enter your ${label}.`;
  if (name.length > 100) return `${label[0].toUpperCase()}${label.slice(1)} must be 100 characters or fewer.`;
  return '';
}

export function validateNewPassword(value) {
  if (value.length < 8) return 'Password must be at least 8 characters.';
  if (value.length > 64) return 'Password must be 64 characters or fewer.';
  if (!/\p{L}/u.test(value) || !/\p{Nd}/u.test(value)) {
    return 'Password must contain at least one letter and one digit.';
  }
  return '';
}

export function validateCurrentPassword(value) {
  if (!value) return 'Enter your password.';
  if (value.length > 64) return 'Password must be 64 characters or fewer.';
  return '';
}

export function validateCategoryName(value) {
  const name = value.trim();
  if (name.length < 2) return 'Category name must be at least 2 characters.';
  if (name.length > 100) return 'Category name must be 100 characters or fewer.';
  return '';
}

export function validateSettingKey(value) {
  const key = value.trim();
  if (!key) return 'Enter a setting key.';
  if (key.length > 100) return 'Key must be 100 characters or fewer.';
  if (!SETTING_KEY_PATTERN.test(key)) return 'Use only letters, digits, dots, hyphens and underscores.';
  return '';
}

export function validateSettingValue(value) {
  if (value.length > 10000) return 'Value must be 10,000 characters or fewer.';
  return '';
}

export const hasErrors = (errors) => Object.values(errors).some(Boolean);
