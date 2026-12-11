import { api } from '@/lib/api';

/** GET /notifications — the signed-in person's notifications, newest first. */
export async function getMyNotifications({ unread = false, limit = 100 } = {}) {
  const { data } = await api.get('/notifications', { params: { limit, ...(unread ? { unread: true } : {}) } });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

/** POST /notifications/{id}/read */
export const markNotificationRead = async (id) =>
  (await api.post(`/notifications/${encodeURIComponent(id)}/read`)).data;
