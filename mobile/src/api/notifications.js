import { api } from '@/lib/api';

// The in-app notifications live on the attendance router (backend attendance_regularisation.py);
// there is no root /notifications route.
const BASE = '/attendance/notifications';

/** GET /attendance/notifications — the signed-in person's notifications, newest first (limit at most 200). */
export async function getMyNotifications({ unread = false, limit = 100 } = {}) {
  const { data } = await api.get(BASE, { params: { limit, ...(unread ? { unread: true } : {}) } });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

/** POST /attendance/notifications/{id}/read */
export const markNotificationRead = async (id) =>
  (await api.post(`${BASE}/${encodeURIComponent(id)}/read`)).data;
