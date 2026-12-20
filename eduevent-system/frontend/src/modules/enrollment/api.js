import { apiRequest } from '../../api/client';

export const enrollmentApi = {
  // Zapis na wydarzenie
  enroll(eventId, userId) {
    return apiRequest(
      `/enrollment/enroll/${eventId}?user_id=${userId}`,
      { method: 'POST' }
    );
  },

  // Pobieranie zapisów konkretnego użytkownika
  getMyEnrollments(userId) {
    return apiRequest(
      `/enrollment/my-enrollments?user_id=${userId}`
    );
  },

  // Anulowanie zapisu
  cancelEnrollment(eventId, userId) {
    return apiRequest(
      `/enrollment/enroll/${eventId}?user_id=${userId}`,
      { method: 'DELETE' }
    );
  },

  // Sprawdzanie dostępności miejsc
  getSeatAvailability(eventId) {
    return apiRequest(
      `/enrollment/seat-availability/${eventId}`
    );
  },

  // Lista potwierdzonych uczestników
  getParticipants(eventId) {
    return apiRequest(
      `/enrollment/participants/${eventId}`
    );
  },
};
