import { api } from '@/lib/api';
import { appendFile, downloadPdf, MULTIPART } from '@/lib/files';
/** Employee self-service profile + security — same endpoints as the web (src/api/meApi.js). Scoped by the token. */
export async function uploadMyPhoto(asset) {
  const fd = new FormData();
  appendFile(fd, 'photo', asset);
  return (await api.put('/me/photo', fd, MULTIPART)).data;
}
export const deleteMyPhoto = async () => (await api.delete('/me/photo')).data;
/**
 * GET /me/id-card — the signed-in employee's own ID card (PDF, front + back) in the company's logo and colour, as on
 * the web My Profile. Saved as a browser download on web, the share sheet on a phone. Returns the file name.
 */
export const downloadMyIdCard = (employeeCode) =>
  downloadPdf('/me/id-card', { fallbackName: `ID_Card_${employeeCode || 'employee'}.pdf` });
/**
 * GET /me/visiting-card — the signed-in employee's own visiting card (PDF, front + back): name, designation, phone,
 * e-mail, the company's website and logo, as on the web My Profile. Saved like the ID card. Returns the file name.
 */
export const downloadMyVisitingCard = (employeeCode) =>
  downloadPdf('/me/visiting-card', { fallbackName: `Visiting_Card_${employeeCode || 'employee'}.pdf` });
/**
 * Edit Profile loads and saves like the HR edit, on the employee's own id (web employeeApi): GET /employees/{id} (every
 * field, the employee's own ID numbers in full), GET /employees/{id}/documents (signed links) and PUT
 * /employees/{id}/form (multipart; for their own id the backend accepts only the fields an employee may change).
 */
export const getEmployeeById = async (id) => (await api.get(`/employees/${encodeURIComponent(id)}`)).data;
export const getEmployeeDocuments = async (id) => (await api.get(`/employees/${encodeURIComponent(id)}/documents`)).data;
export const putEmployeeForm = async (id, formData) =>
  (await api.put(`/employees/${encodeURIComponent(id)}/form`, formData, MULTIPART)).data;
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
