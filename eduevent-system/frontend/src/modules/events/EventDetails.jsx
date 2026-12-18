import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getEvent, listCategories } from './eventsApi';
import { formatDateTime } from './helpers';
import StatusBadge from './StatusBadge.jsx';
import EventActions from './EventActions.jsx';

export default function EventDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [ev, cats] = await Promise.all([getEvent(id), listCategories()]);
      setEvent(ev);
      setCategories(cats);
    } catch (err) {
      setError(err.status === 404 ? 'This event does not exist or was deleted.' : err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  if (loading) return <main className="ev-page"><p>Loading…</p></main>;
  if (error || !event) {
    return (
      <main className="ev-page">
        <p className="ev-alert ev-alert-error" role="alert">{error}</p>
        <Link to="/events">Back to my events</Link>
      </main>
    );
  }

  const category = categories.find((c) => c.id === event.category_id);

  return (
    <main className="ev-page">
      <p><Link to="/events">All my events</Link></p>
      <header className="ev-header">
        <h1>{event.title}</h1>
        <StatusBadge status={event.status} />
      </header>

      <dl className="ev-details">
        <dt>Starts</dt><dd>{formatDateTime(event.start_time)}</dd>
        <dt>Ends</dt><dd>{formatDateTime(event.end_time)}</dd>
        <dt>Location</dt><dd>{event.location}</dd>
        <dt>Seats</dt><dd>{event.max_capacity}</dd>
        <dt>Category</dt><dd>{category ? category.name : `#${event.category_id}`}</dd>
      </dl>

      <EventActions
        event={event}
        onError={setError}
        onDone={(kind) => (kind === 'deleted' ? navigate('/events') : load())}
      />
    </main>
  );
}
