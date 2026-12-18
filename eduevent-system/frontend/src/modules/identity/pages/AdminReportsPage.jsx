import { Link } from 'react-router-dom';
import { identityApi } from '../api';
import Alert from '../components/Alert';
import Loader from '../components/Loader';
import LoadError from '../components/LoadError';
import PageHeader from '../components/PageHeader';
import { useLoad } from '../hooks';
import { formatDateTime } from '../utils';

const SOURCES = [
  { key: 'events', label: 'Events' },
  { key: 'enrollment', label: 'Enrollment' },
  { key: 'attendance', label: 'Attendance' },
];

const SOURCE_STATES = {
  ok: 'Connected',
  not_configured: 'Not configured',
  unavailable: 'Unavailable',
  invalid_response: 'Invalid response',
};

const UNITS = {
  event_count: 'events',
  registration_count: 'registrations',
  attendance_count: 'attendances',
};

const USER_ID_KEYS = ['organizer_id', 'participant_id', 'user_id'];

const humanize = (key) => key.replace(/_id$/, '').replace(/_count$/, '').replace(/_/g, ' ');

const capitalize = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

function describeMetric(item) {
  const entries = Object.entries(item || {});
  const idEntry = entries.find(([key]) => key.endsWith('_id'));
  const valueEntry = entries.find(([key, value]) => typeof value === 'number' && !key.endsWith('_id'));
  const labelEntry = entries.find(([, value]) => typeof value === 'string');

  let label = 'Unknown';
  let href = null;
  if (labelEntry) {
    label = labelEntry[1];
  } else if (idEntry) {
    label = `${capitalize(humanize(idEntry[0]))} #${idEntry[1]}`;
  }
  if (idEntry && USER_ID_KEYS.includes(idEntry[0])) {
    href = `/admin/users/${idEntry[1]}`;
  }

  return {
    label,
    href,
    value: valueEntry ? valueEntry[1] : 0,
    unit: valueEntry ? UNITS[valueEntry[0]] || humanize(valueEntry[0]) : '',
  };
}

function MetricList({ title, items }) {
  const rows = items.map(describeMetric);
  const max = Math.max(1, ...rows.map((row) => row.value));

  return (
    <section className="idn-section" aria-label={title}>
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className="idn-section-note">No data reported yet.</p>
      ) : (
        <ul className="idn-bars">
          {rows.map((row, index) => (
            <li key={`${row.label}-${index}`}>
              <div className="idn-bar-head">
                {row.href ? <Link to={row.href}>{row.label}</Link> : <span>{row.label}</span>}
                <span className="idn-bar-value">
                  {row.value} {row.unit}
                </span>
              </div>
              <div className="idn-bar-track" aria-hidden="true">
                <div className="idn-bar-fill" style={{ width: `${(row.value / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AdminReportsPage() {
  const { data, error, loading, reload } = useLoad(() => identityApi.getReportSummary(), []);
  const summary = data?.summary;

  return (
    <div className="idn-stack idn-stack-lg">
      <PageHeader
        title="Reports"
        description="Platform-wide figures collected from the events, enrollment and attendance modules."
        actions={
          <button type="button" className="idn-btn" onClick={reload} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        }
      />

      {loading && !data && <Loader label="Collecting report data…" />}
      {error && <LoadError error={error} onRetry={reload} />}

      {data && (
        <>
          {data.partial && (
            <Alert kind="warning">
              Some modules did not respond, so these figures may be incomplete.
            </Alert>
          )}

          <section className="idn-section" aria-labelledby="idn-totals-title">
            <h2 id="idn-totals-title">Totals</h2>
            <dl className="idn-totals">
              <div>
                <dt>Events</dt>
                <dd>{summary.event_count}</dd>
              </div>
              <div>
                <dt>Registrations</dt>
                <dd>{summary.registration_count}</dd>
              </div>
              <div>
                <dt>Attendances</dt>
                <dd>{summary.attendance_count}</dd>
              </div>
              <div>
                <dt>Attendance rate</dt>
                <dd>{summary.attendance_rate}%</dd>
              </div>
            </dl>
            <p className="idn-section-note">Generated {formatDateTime(data.generated_at)}.</p>
          </section>

          <section className="idn-section" aria-labelledby="idn-sources-title">
            <h2 id="idn-sources-title">Data sources</h2>
            <ul className="idn-sources">
              {SOURCES.map((source) => {
                const state = data.sources?.[source.key] || 'unavailable';
                return (
                  <li key={source.key}>
                    <span>{source.label}</span>
                    <span className={`idn-badge ${state === 'ok' ? 'idn-badge-active' : 'idn-badge-inactive'}`}>
                      {SOURCE_STATES[state] || state}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <MetricList title="Popular categories" items={summary.category_popularity} />
          <MetricList title="Organizer activity" items={summary.organizer_activity} />
          <MetricList title="Participant activity" items={summary.participant_activity} />
        </>
      )}
    </div>
  );
}
