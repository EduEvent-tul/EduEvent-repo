import { identityApi } from '../api';
import { useLoad } from '../hooks';
import { formatDateTime, getTokenExpiry } from '../utils';
import { RoleBadge, StatusBadge } from './Badges';
import Loader from './Loader';
import LoadError from './LoadError';

export default function SessionPanel() {
  const { data, error, loading, reload } = useLoad(() => identityApi.getContext(), []);
  const expiry = getTokenExpiry(localStorage.getItem('token') || '');

  return (
    <section className="idn-section" aria-labelledby="idn-session-title">
      <div className="idn-section-head">
        <h2 id="idn-session-title">Current session</h2>
        <button type="button" className="idn-btn idn-btn-sm" onClick={reload} disabled={loading}>
          Refresh
        </button>
      </div>
      {loading && !data && <Loader />}
      {error && <LoadError error={error} onRetry={reload} />}
      {data && (
        <dl className="idn-facts">
          <div>
            <dt>User ID</dt>
            <dd>{data.user_id}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>
              <RoleBadge role={data.role} />
            </dd>
          </div>
          <div>
            <dt>Account</dt>
            <dd>
              <StatusBadge active={data.is_active} />
            </dd>
          </div>
          <div>
            <dt>Session expires</dt>
            <dd>{expiry ? formatDateTime(expiry) : '—'}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
