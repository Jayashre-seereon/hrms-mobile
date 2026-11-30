import { api } from '@/lib/api';
import { appendFile, MULTIPART } from '@/lib/files';
/** Employee self-service profile + security — same endpoints as the web (src/api/meApi.js). Scoped by the token. */
export async function uploadMyPhoto(asset) {
  const fd = new FormData();
  appendFile(fd, 'photo', asset);
  return (await api.put('/me/photo', fd, MULTIPART)).data;
}
export const deleteMyPhoto = async () => (await api.delete('/me/photo')).data;
export const getMyHierarchy = async () => (await api.get('/me/hierarchy')).data;
export const getMySecurity = async () => (await api.get('/me/security')).data;
export const revokeMySession = async (id) => (await api.delete(`/me/sessions/${encodeURIComponent(id)}`)).data;
export const revokeOtherSessions = async () => (await api.post('/me/sessions/revoke-others')).data;
export async function getLoginHistory(limit = 10) {
  const { data } = await api.get('/me/login-history', { params: { limit } });
  return Array.isArray(data) ? data : (data?.items ?? []);
}
/** FastAPI error → { status, fields: { field: message }, general } (web parseApiError). */
export function parseApiError(err) {
  const detail = err?.response?.data?.detail;
  const fields = {};
  let general = '';
  if (Array.isArray(detail)) {
    detail.forEach((d) => {
      const key = Array.isArray(d?.loc) ? d.loc[d.loc.length - 1] : '';
      if (key && key !== 'body') fields[key] = d.msg;
      else general = general || d?.msg || '';
    });
  } else if (typeof detail === 'string') general = detail;
  return { status: err?.response?.status, fields, general };
}
