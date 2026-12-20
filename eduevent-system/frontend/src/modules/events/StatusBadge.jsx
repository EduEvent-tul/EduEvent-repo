import { STATUS_LABELS } from './helpers';

export default function StatusBadge({ status }) {
  return <span className={`ev-badge ev-badge-${status}`}>{STATUS_LABELS[status] || status}</span>;
}
