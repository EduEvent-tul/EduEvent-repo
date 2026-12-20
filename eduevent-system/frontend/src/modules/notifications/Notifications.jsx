import { useEffect, useEffectEvent, useId, useState } from 'react';
import { getHistory, markRead } from './api';

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

const accessErrors = {
  401: 'Your session has expired. Sign in again.',
  403: 'Only participants can view notifications.',
};

function Message({ text }) {
  const [subject, ...lines] = text.split(/\r?\n/);
  return (
    <p className="nf-message">
      {lines.length > 0 ? <><strong>{subject}</strong><br />{lines.join('\n')}</> : text}
    </p>
  );
}

/**
 * Participant history with All and Unread filters. Changing the account resets the feed.
 * @param {{ token?: string|null, onUnauthorized?: () => void }} props
 * Pass the Identity token or use the shared stored token. A 401 invokes onUnauthorized.
 */
export default function Notifications({ token = localStorage.getItem('token'), onUnauthorized }) {
  const titleId = useId();
  return (
    <section className="notification-feed" aria-labelledby={titleId} lang="en">
      <h2 id={titleId}>Notifications</h2>
      {token ? (
        // Reset history immediately when Identity switches accounts.
        <History key={token} token={token} onUnauthorized={onUnauthorized} />
      ) : (
        <p role="status">Sign in to see your notifications.</p>
      )}
    </section>
  );
}

function History({ token, onUnauthorized }) {
  const messageId = useId();
  const [query, setQuery] = useState({ unreadOnly: false });
  const [items, setItems] = useState(null);
  const [saving, setSaving] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  const unauthorized = useEffectEvent(() => onUnauthorized?.());

  useEffect(() => {
    let active = true;
    getHistory(token, query.unreadOnly)
      .then((rows) => { if (active) setItems(rows); })
      .catch((err) => { if (active) setError(err); });
    return () => { active = false; };
  }, [token, query]);

  useEffect(() => {
    if (error?.status === 401) unauthorized();
  }, [error]);

  function load(unreadOnly) {
    setNotice('');
    setError(null);
    setItems(null);
    setQuery({ unreadOnly });
  }

  async function handleRead(id) {
    setError(null);
    setNotice('');
    setSaving(id);
    try {
      await markRead(token, id);
      setItems((rows) => query.unreadOnly
        ? rows.filter((row) => row.id !== id)
        : rows.map((row) => row.id === id ? { ...row, isRead: true } : row));
      setNotice('Marked as read.');
    } catch (err) {
      if (err.status === 404) {
        setItems((rows) => rows.filter((row) => row.id !== id));
        setNotice('This notification is no longer available.');
      } else {
        setError(err);
      }
    } finally {
      setSaving(null);
    }
  }

  if (accessErrors[error?.status]) {
    return <p role="alert">{accessErrors[error.status]}</p>;
  }

  const loading = items === null && !error;
  const unread = items?.filter((item) => !item.isRead).length;
  // Keep the active view stable until a read update completes.
  const busy = saving !== null;
  return (
    <>
      <div className="nf-toolbar">
        <div className="nf-filters" role="group" aria-label="Filter notifications">
          <button type="button" aria-pressed={!query.unreadOnly} disabled={busy}
            onClick={() => load(false)}>All</button>
          <button type="button" aria-pressed={query.unreadOnly} disabled={busy}
            onClick={() => load(true)}>
            Unread
            {unread > 0 && <span className="nf-count"> {unread}</span>}
          </button>
        </div>
        <button type="button" className="nf-refresh" disabled={busy || loading}
          onClick={() => load(query.unreadOnly)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true">
            <path d="M20 5v6h-6m6 0a8 8 0 1 0-1.6 6" />
          </svg>
          {error && !items ? 'Try again' : 'Refresh'}
        </button>
      </div>
      <p className="nf-status" role="status">{loading ? 'Loading notifications…' : notice}</p>
      {error && (
        <p role="alert">{items
          ? 'Could not mark this notification as read. Please try again.'
          : 'Could not load notifications.'}</p>
      )}
      {items?.length === 0 && (
        <p className="nf-empty" role="status">
          {query.unreadOnly ? 'You have no unread notifications.' : 'You have no notifications yet.'}
        </p>
      )}
      {items?.length > 0 && (
        <ol aria-label="Notification history">
          {items.map(({ id, message, isRead, createdAt }) => (
            <li key={id} className={isRead ? 'nf-read' : 'nf-unread'}>
              <div id={`${messageId}-${id}`}>
                <div className="nf-meta">
                  <span>{isRead ? 'Read' : 'Unread'}</span>
                  <time dateTime={createdAt}>{dateFormat.format(new Date(createdAt))}</time>
                </div>
                <Message text={message} />
              </div>
              {!isRead && (
                <button type="button" className="nf-mark" aria-describedby={`${messageId}-${id}`}
                  disabled={busy} onClick={() => handleRead(id)}>
                  {saving === id ? 'Saving…' : 'Mark as read'}
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
