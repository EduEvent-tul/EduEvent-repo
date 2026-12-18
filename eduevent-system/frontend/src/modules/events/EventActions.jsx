import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { archiveEvent, deleteEvent, publishEvent } from './eventsApi';
import { canManage } from './helpers';

export default function EventActions({ event, onDone, onError }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);

  if (!canManage(user, event)) return null;

  async function run(action, kind, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    try {
      await action();
      onDone?.(kind);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ev-actions">
      {event.status !== 'archived' && (
        <Link className="ev-btn" to={`/events/${event.id}/edit`}>Edit</Link>
      )}
      {event.status === 'draft' && (
        <button className="ev-btn ev-btn-primary" disabled={busy} onClick={() => run(() => publishEvent(event.id), 'changed')}>
          Publish
        </button>
      )}
      {event.status === 'published' && (
        <button className="ev-btn" disabled={busy} onClick={() => run(() => archiveEvent(event.id), 'changed')}>
          Archive
        </button>
      )}
      <button
        className="ev-btn ev-btn-danger"
        disabled={busy}
        onClick={() => run(() => deleteEvent(event.id), 'deleted', `Delete "${event.title}"? This cannot be undone.`)}
      >
        Delete
      </button>
    </div>
  );
}
