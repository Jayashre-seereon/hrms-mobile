import { api, errorMessage } from '@/lib/api';
import { MULTIPART, appendFile } from '@/lib/files';
/**
 * Apply for resignation — same endpoints and field mapping as the web app (src/api/resignation_api.js +
 * exit/data/resignation_adapter.js). The resignation itself, its three approvals and the Full & Final settlement are
 * in api/careerExit.js.
 */
const BASE = '/resignations';
const clean = (v) => String(v ?? '').trim();
const unwrap = (data) => (data?.data != null ? data.data : data);

/** Resignation letter rules of the API: PDF / JPG / JPEG / PNG, at most 5 MB. */
export const LETTER_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
export const LETTER_MAX_BYTES = 5 * 1024 * 1024;

/** Why a picked letter cannot be sent, or '' when it is fine (web validateLetter). */
export function letterProblem(file) {
  if (!file) return '';
  if (file.mimeType && !LETTER_TYPES.includes(file.mimeType)) return 'Letter must be a PDF, JPG, JPEG or PNG file.';
  if (file.size > LETTER_MAX_BYTES) return 'Letter must be 5 MB or smaller.';
  return '';
}

/** The web resignationErrorMessage: the server's own words, else a message for 409 / 403. */
export function resignationError(err, fallback = 'Something went wrong') {
  const status = err?.response?.status;
  const detail = err?.response?.data?.detail ?? err?.response?.data?.message;
  if (!detail && status === 409) return 'You already have an active resignation.';
  if (!detail && status === 403) return 'You are not allowed to do this.';
  return errorMessage(err, fallback);
}

/** GET /resignations/reasons — the Reason dropdown (only these values are accepted). */
export async function getResignationReasons() {
  const d = unwrap((await api.get(`${BASE}/reasons`)).data);
  const items = Array.isArray(d) ? d : (d?.items ?? d?.results ?? d?.reasons ?? []);
  return items
    .map((o) => (typeof o === 'string' ? o : (o?.value ?? o?.name ?? o?.label ?? o?.reason ?? '')))
    .map(clean)
    .filter(Boolean);
}

/**
 * POST /resignations/apply (multipart). The employee, manager, company and branch come from the profile on the
 * server. `letter`: a picked file { uri, name, mimeType, size, file? }. `emailSubject` / `emailMessage`: the mail to
 * the first approvers, as the employee wrote or edited it.
 */
export async function applyForResignation({ reason, requestedLwd, note, letter, emailSubject, emailMessage }) {
  const fd = new FormData();
  fd.append('reason', clean(reason));
  fd.append('requested_last_working_day', requestedLwd);
  fd.append('resignation_note', clean(note));
  if (clean(emailSubject)) fd.append('email_subject', clean(emailSubject));
  if (clean(emailMessage)) fd.append('email_message', clean(emailMessage));
  if (letter) appendFile(fd, 'resignation_letter', letter);
  return unwrap((await api.post(`${BASE}/apply`, fd, MULTIPART)).data);
}
