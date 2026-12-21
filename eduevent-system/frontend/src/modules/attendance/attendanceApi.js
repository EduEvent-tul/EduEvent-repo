import { apiRequest } from '../../api/client';

export const attendanceApi = {
  // Get confirmed participants and their attendance status
  getAttendance(eventId) {
    return apiRequest(`/attendance/${eventId}`);
  },

  // Mark a participant as present
  confirmAttendance(eventId, registrationId) {
    return apiRequest(`/attendance/${eventId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({
        registration_id: registrationId,
      }),
    });
  },
};