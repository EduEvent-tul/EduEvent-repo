import './attendance.css';

import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import { attendanceApi } from './attendanceApi';

function formatDate(date) {
  if (!date) return '-';

  return new Date(date).toLocaleString('pl-PL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function AttendancePage() {
  const { eventId } = useParams();

  const [attendees, setAttendees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmingId, setConfirmingId] = useState(null);

  async function loadAttendance() {
    try {
      setLoading(true);
      setError('');

      const data = await attendanceApi.getAttendance(eventId);
      setAttendees(data);
    } catch (err) {
      setError(err.message || 'Failed to load attendees.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAttendance();
  }, [eventId]);

  async function handleConfirm(registrationId) {
    try {
      setConfirmingId(registrationId);
      setActionError('');

      const result = await attendanceApi.confirmAttendance(
        eventId,
        registrationId
      );

      setAttendees(previous =>
        previous.map(attendee =>
          attendee.registration_id === registrationId
            ? {
                ...attendee,
                is_present: result.is_present,
                confirmed_at: result.confirmed_at,
              }
            : attendee
        )
      );
    } catch (err) {
      setActionError(err.message || 'Failed to confirm attendance.');
    } finally {
      setConfirmingId(null);
    }
  }

  const presentCount = attendees.filter(
    attendee => attendee.is_present
  ).length;

  return (
    <main className="attendance-page">
      <header className="attendance-header">
        <div>
          <p className="attendance-eyebrow">EDUEVENT / ATTENDANCE</p>
          <h1>Event Attendance</h1>
          <p>Manage attendance for event #{eventId}.</p>
        </div>

        <button
          className="attendance-refresh"
          onClick={loadAttendance}
          disabled={loading}
        >
          Refresh
        </button>
      </header>

      <section className="attendance-stats">
        <div className="attendance-stat-card">
          <span>Total participants</span>
          <strong>{attendees.length}</strong>
        </div>

        <div className="attendance-stat-card">
          <span>Present</span>
          <strong>{presentCount}</strong>
        </div>

        <div className="attendance-stat-card">
          <span>Not present</span>
          <strong>{attendees.length - presentCount}</strong>
        </div>
      </section>

      <section className="attendance-content">
        <div className="attendance-section-heading">
          <div>
            <h2>Participants</h2>
            <p>Confirm attendance when a participant arrives.</p>
          </div>
        </div>

        {error && (
          <div className="attendance-error">{error}</div>
        )}

        {actionError && (
          <div className="attendance-error">{actionError}</div>
        )}

        {loading ? (
          <div className="attendance-empty">
            Loading participants...
          </div>
        ) : !error && attendees.length === 0 ? (
          <div className="attendance-empty">
            <h3>No participants found</h3>
            <p>There are no confirmed registrations for this event.</p>
          </div>
        ) : !error ? (
          <div className="attendance-table-wrapper">
            <table className="attendance-table">
              <thead>
                <tr>
                  <th>Registration ID</th>
                  <th>First name</th>
                  <th>Last name</th>
                  <th>Email</th>
                  <th>Attendance</th>
                  <th>Confirmed at</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {attendees.map(attendee => (
                  <tr key={attendee.registration_id}>
                    <td>#{attendee.registration_id}</td>
                    <td>{attendee.first_name}</td>
                    <td>{attendee.last_name}</td>
                    <td>{attendee.email}</td>

                    <td>
                      <span className={
                        attendee.is_present
                          ? 'attendance-status present'
                          : 'attendance-status absent'
                      }>
                        {attendee.is_present ? 'Present' : 'Not present'}
                      </span>
                    </td>

                    <td>{formatDate(attendee.confirmed_at)}</td>

                    <td>
                      <button
                        className="attendance-confirm"
                        disabled={
                          attendee.is_present ||
                          confirmingId === attendee.registration_id
                        }
                        onClick={() =>
                          handleConfirm(attendee.registration_id)
                        }
                      >
                        {confirmingId === attendee.registration_id
                          ? 'Saving...'
                          : attendee.is_present
                            ? 'Confirmed'
                            : 'Obecny'}
                      </button>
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