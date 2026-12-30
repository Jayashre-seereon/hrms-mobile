import { api } from '@/lib/api';
import { MULTIPART, appendFile, downloadFile, downloadPdf } from '@/lib/files';
/**
 * Reimbursements — the same endpoints as the web app (src/api/reimbursementApi.js):
 *  - /reimbursements/flow      which role does each of the two approval steps, and the caller's own steps
 *  - /reimbursements/requests  the claims: mine, claim with proof files, approve, reject, pay, cancel, slip
 * Every answer is used as the server sends it (the web reads the same fields).
 */
const REQUESTS = '/reimbursements/requests';
const path = (id, action) => `${REQUESTS}/${encodeURIComponent(id)}/${action}`;
const data = (res) => res.data;
/** Several photos on a phone connection take longer than an ordinary call. */
const UPLOAD = { ...MULTIPART, timeout: 180000 };

export const PAYMENT_MODES = ['Bank transfer', 'Cash', 'Petty cash'];

/** { configured, my_steps, steps: [{ key, label, order, roles: [{ id, name }] }] } */
export const getReimbursementFlow = () => api.get('/reimbursements/flow').then(data);

/** The signed-in employee's own claims, newest first, each with its approval steps and `actions`. */
export const getMyClaims = () => api.get(`${REQUESTS}/mine`).then((res) => res.data?.items ?? []);

/** { status?, search?, page, page_size } → { items, total, page, page_size, counts, can_request, can_claim } */
export const listClaims = (params) => api.get(REQUESTS, { params }).then(data);

function form(fields, files) {
  const fd = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value != null && value !== '') fd.append(key, String(value));
  });
  files.forEach((file) => appendFile(fd, 'proofs', file));
  return fd;
}

/** `{ amount, expense_date, description, payment_mode, email_subject, email_message }` + at least one proof file. */
export const submitClaim = (fields, files) => api.post(`${REQUESTS}/mine/upload`, form(fields, files), UPLOAD).then(data);

/** Claim form of someone who may raise for others → { claim_types, categories, employees } (first 50 matching `search`). */
export const getClaimOptions = (search) =>
  api.get(`${REQUESTS}/options`, { params: search ? { search } : undefined }).then(data);
/** Raise a claim for an employee: `{ employee_id, claim_type, category, amount, expense_date, description, bill_no, attachments }`. */
export const raiseClaimFor = (body) => api.post(REQUESTS, body).then(data);

/** The step being decided goes with the decision: the server answers 409 when the claim has moved on. */
export const approveClaim = (id, body) => api.post(path(id, 'approve'), body).then(data);
export const rejectClaim = (id, body) => api.post(path(id, 'reject'), body).then(data);
/** `{ remarks, email_subject, email_message }`; the employee's own withdrawal mails the first approvers. */
export const cancelClaim = (id, body) => api.post(path(id, 'cancel'), body).then(data);
/** The final approver records the payment: `{ paid_on, method, reference, remarks, email_* }` + proof of payment. */
export const payClaim = (id, fields, files) => api.post(path(id, 'pay'), form(fields, files), UPLOAD).then(data);

export const openClaimProof = (id, file) => downloadFile(path(id, `proofs/${file.index}`), file.name);
export const openPaymentProof = (id, file) => downloadFile(path(id, `payment-proofs/${file.index}`), file.name);
/** The reimbursement slip (PDF) of a paid claim. */
export const openClaimSlip = (claim) =>
  downloadPdf(path(claim.id, 'slip'), { fallbackName: `${claim.request_no}-slip.pdf` });
