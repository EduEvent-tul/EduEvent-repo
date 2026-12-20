import { enrollmentApi } from './api';
import { useAuth } from '../../context/AuthContext';
import { useState } from 'react';

export default function EnrollButton({ eventId, onSuccess }) {
  const { user } = useAuth();

  const userId = user?.id ?? user?.user_id;

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleEnroll() {
    if (!userId) {
      setError('Musisz się zalogować, żeby zapisać się na wydarzenie.');
      setMessage('');
      return;
    }

    if (!eventId) {
      setError('Nie znaleziono ID wydarzenia.');
      setMessage('');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setMessage('');

      const result = await enrollmentApi.enroll(eventId, userId);

      setMessage('Zapisano na wydarzenie!');

      if (onSuccess) {
        onSuccess(result);
      }
    } catch (err) {
      setError(err.message || 'Nie udało się zapisać na wydarzenie.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="enroll-button-container">
      <button
        type="button"
        className="enroll-button"
        onClick={handleEnroll}
        disabled={loading || !eventId}
      >
        {loading ? 'Zapisywanie...' : 'Zapisz się'}
      </button>

      {message && (
        <p className="enroll-success">{message}</p>
      )}

      {error && (
        <p className="enroll-error">{error}</p>
      )}
    </div>
  );
}
