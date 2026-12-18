import { roleLabel } from '../utils';

export function RoleBadge({ role }) {
  const key = String(role).toLowerCase();
  return <span className={`idn-badge idn-badge-${key}`}>{roleLabel(role)}</span>;
}

export function StatusBadge({ active }) {
  return (
    <span className={`idn-badge ${active ? 'idn-badge-active' : 'idn-badge-inactive'}`}>
      {active ? 'Active' : 'Deactivated'}
    </span>
  );
}
