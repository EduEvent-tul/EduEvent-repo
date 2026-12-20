import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { listCategories, listEvents } from './eventsApi';
import { currentUserId, formatDateTime } from './helpers';
import StatusBadge from './StatusBadge.jsx';
import EventActions from './EventActions.jsx';

export default function EventsDashboard() {
  const { user } = useAuth();
  const uid = currentUserId(user);
  const isOrganizer = String(user?.role || '').toUpperCase() === 'ORGANIZER';

  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(isOrganizer);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('all');
  const [onlyMine, setOnlyMine] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [eventList, categoryList] = await Promise.all([listEvents(), listCategories()]);
      setEvents(eventList);
      setCategories(categoryList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isOrganizer) load();
  }, [isOrganizer]);

  const categoryName = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c.name])), [categories]);

  const visible = useMemo(() => {
    return events
      .filter((e) => status === 'all' || e.status === status)
      .filter((e) => !(onlyMine && uid != null) || Number(e.organizer_id) === Number(uid))
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
  }, [events, status, onlyMine, uid]);

  if (!isOrganizer) {
    return (
      <main className="ev-page">
        <h1>My events</h1>
        <p className="ev-alert ev-alert-info">
          Event management is for organizers. <Link to="/login">Log in</Link> with an organizer account to continue.
        </p>
      </main>
    );
  }

  return (
    <main className="ev-page">
      <header className="ev-header">
        <h1>My events</h1>
        <Link className="ev-btn ev-btn-primary" to="/create-event">New event</Link>
      </header>

      <div className="ev-filters">
        <label>
          Status{' '}
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        {uid != null && (
          <label>
            <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> Only my events
          </label>
        )}
      </div>

      {error && <p className="ev-alert ev-alert-error" role="alert">{error}</p>}
      {loading && <p>Loading events…</p>}

      {!loading && !error && visible.length === 0 && (
        <div className="ev-empty">
          <p>No events match. Create the first one to see it here.</p>
          <Link className="ev-btn ev-btn-primary" to="/create-event">New event</Link>
        </div>
      )}

      {visible.length > 0 && (
        <div className="ev-table-wrap">
          <table className="ev-table">
            <thead>
              <tr>
                <th>Title</th><th>Start</th><th>Location</th><th>Seats</th><th>Category</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((event) => (
                <tr key={event.id}>
                  <td><Link to={`/events/${event.id}`}>{event.title}</Link></td>
                  <td>{formatDateTime(event.start_time)}</td>
                  <td>{event.location}</td>
                  <td>{event.max_capacity}</td>
                  <td>{categoryName[event.category_id] ?? `#${event.category_id}`}</td>
                  <td><StatusBadge status={event.status} /></td>
                  <td>
                    <EventActions event={event} onDone={load} onError={setError} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
