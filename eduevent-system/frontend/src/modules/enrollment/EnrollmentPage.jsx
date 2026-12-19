import './enrollment.css';

import { useEffect, useMemo, useState } from 'react';

import { enrollmentApi } from './api';
import { mockEnrollments } from './mock';
import { useAuth } from '../../context/AuthContext';

function formatDate(date) {
  if (!date) return '-';

  return new Date(date).toLocaleString('pl-PL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function StatusBadge({ status }) {
  const normalized = String(status || '').toLowerCase();

  const labels = {
    confirmed: 'Confirmed',
    cancelled: 'Cancelled',
    waiting: 'Waiting list',
    waitlisted: 'Waiting list',
  };

  return (
    <span className={`enrollment-status ${normalized}`}>
      {labels[normalized] || status}
    </span>
  );
}

export function EnrollmentPage() {
  const { user } = useAuth();

  const userId = user?.id ?? user?.user_id;

  const [enrollments, setEnrollments] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [cancellingId, setCancellingId] = useState(null);

  async function loadEnrollments() {
    if (!userId) {
      setError('Nie znaleziono ID zalogowanego użytkownika.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');

      // const data = await enrollmentApi.getMyEnrollments(userId);
      // setEnrollments(data);
      // MOCK MODE – tymczasowo nie korzystamy z backendu
      await new Promise(resolve => setTimeout(resolve, 500));

      setEnrollments(mockEnrollments);
    } catch (err) {
      setError(err.message || 'Nie udało się pobrać zapisów.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEnrollments();
  }, [userId]);

  async function handleCancel(enrollment) {
    const confirmed = window.confirm(
      `Czy na pewno chcesz anulować zapis na wydarzenie ${enrollment.event_id}?`
    );

    if (!confirmed) return;

    try {
      setCancellingId(enrollment.id);
      setActionError('');

      await enrollmentApi.cancelEnrollment(
        enrollment.event_id,
        userId
      );

      await loadEnrollments();
    } catch (err) {
      setActionError(err.message || 'Nie udało się anulować zapisu.');
    } finally {
      setCancellingId(null);
    }
  }

  const filteredEnrollments = useMemo(() => {
    if (filter === 'all') return enrollments;

    return enrollments.filter(
      item => item.status.toLowerCase() === filter
    );
  }, [enrollments, filter]);

  const confirmedCount = enrollments.filter(
    item => item.status.toLowerCase() === 'confirmed'
  ).length;

  const cancelledCount = enrollments.filter(
    item => item.status.toLowerCase() === 'cancelled'
  ).length;

  const waitingCount = enrollments.filter(
    item => ['waiting', 'waitlisted'].includes(
      item.status.toLowerCase()
    )
  ).length;

  return (
    <main className="enrollment-page">
      <header className="enrollment-header">
        <div>
          <p className="enrollment-eyebrow">EDUEVENT / ENROLLMENT</p>
          <h1>My Dashboard</h1>
          <p>Manage your event registrations in one place.</p>
        </div>
      </header>

      <section className="enrollment-stats">
        <div className="stat-card">
          <span>All registrations</span>
          <strong>{enrollments.length}</strong>
        </div>

        <div className="stat-card">
          <span>Confirmed</span>
          <strong>{confirmedCount}</strong>
        </div>

        <div className="stat-card">
          <span>Waiting list</span>
          <strong>{waitingCount}</strong>
        </div>

        <div className="stat-card">
          <span>Cancelled</span>
          <strong>{cancelledCount}</strong>
        </div>
      </section>

      <section className="enrollment-content">
        <div className="section-heading">
          <div>
            <h2>My Enrollments</h2>
            <p>Here you can manage your registrations. UWAGA to są mockowe dane. Żeby pobierać z API trzeba wejść na ten komponent i odkomentować pobieranie w loadEnrollments</p>
          </div>

          <button
            className="refresh-button"
            onClick={loadEnrollments}
            disabled={loading}
          >
            ↻ Refresh
          </button>
        </div>

        <div className="enrollment-filters">
          {['all', 'confirmed', 'waiting', 'cancelled'].map(value => (
            <button
              key={value}
              className={filter === value ? 'active' : ''}
              onClick={() => setFilter(value)}
            >
              {value === 'all' ? 'All' :
               value === 'waiting' ? 'Waiting list' :
               value.charAt(0).toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>

        {error && <div className="error-message">{error}</div>}
        {actionError && (
          <div className="error-message">{actionError}</div>
        )}

        {loading ? (
          <div className="empty-message">Loading registrations...</div>
        ) : !error && filteredEnrollments.length === 0 ? (
          <div className="empty-message">
            <h3>No registrations found</h3>
            <p>You don't have any registrations in this category.</p>
          </div>
        ) : !error ? (
          <div className="table-wrapper">
            <table className="enrollment-table">
              <thead>
                <tr>
                  <th>Registration ID</th>
                  <th>Event ID</th>
                  <th>Registration date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredEnrollments.map(item => (
                  <tr key={item.id}>
                    <td>#{item.id}</td>
                    <td>Event #{item.event_id}</td>
                    <td>{formatDate(item.registered_at)}</td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td>
                      {item.status.toLowerCase() !== 'cancelled' ? (
                        <button
                          className="cancel-button"
                          disabled={cancellingId === item.id}
                          onClick={() => handleCancel(item)}
                        >
                          {cancellingId === item.id
                            ? 'Cancelling...'
                            : 'Cancel'}
                        </button>
                      ) : (
                        <span className="muted-text">No actions</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </main>
  );
}
