import { api } from '@/lib/api';
import { saveBytes, saveText } from '@/lib/files';
/**
 * Career & Exit — the same endpoints as the web app (src/api/careerExitApi.js):
 *  - /career-exit/flow                       which role does each of the three approval steps
 *  - /career-exit/resignation-requests       a resignation with its steps: mine, approve, reject, withdraw, letter
 *  - /career-exit/resignation-approvals      the Resignation Approvals page (pending / history / all tabs)
 *  - /career-exit/fnf                        the Full & Final settlement made by the final approval
 * Every answer is used as the server sends it (the web reads the same fields).
 */
const REQUESTS = '/career-exit/resignation-requests';
const DESK = '/career-exit/resignation-approvals';
const FNF = '/career-exit/fnf';
const path = (base, id, action) => `${base}/${encodeURIComponent(id)}${action ? `/${action}` : ''}`;
const data = (res) => res.data;

/** The server's file name from Content-Disposition, else `fallback`. */
function fileName(res, fallback) {
  const disposition = res.headers?.['content-disposition'] || '';
  const m = disposition.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
  return decodeURIComponent(m?.[1] || m?.[2] || fallback);
}

/** A refused binary download carries its JSON error as bytes: read `detail` out of it (as lib/files downloadPdf). */
function readByteError(error) {
  const body = error?.response?.data;
  if (body && typeof body === 'object' && typeof body.byteLength === 'number') {
    try {
      const u8 = new Uint8Array(body);
      let text = '';
      for (let i = 0; i < u8.length; i += 1) text += String.fromCharCode(u8[i]);
      error.response.data = JSON.parse(text);
    } catch {
      error.response.data = {};
    }
  }
  return error;
}

/* ------------------------------------------------------------------ flow */

/** { configured, my_steps, steps: [{ key, label, order, roles: [{ id, name }] }] } */
export const getExitFlow = () => api.get('/career-exit/flow').then(data);

/* ------------------------------------------------------------------ the employee's own */

/** The signed-in employee's resignations, newest first, each with its approval steps. */
export const getMyResignations = () => api.get(`${REQUESTS}/mine`).then((res) => res.data?.items ?? []);

/** Withdraw a resignation still waiting. `email_subject` / `email_message`: the mail to the first approvers. */
export const withdrawResignation = (id, { remarks, email_subject, email_message }) =>
  api.post(path(REQUESTS, id, 'withdraw'), { remarks, email_subject, email_message }).then(data);

/** The employee's own Full & Final settlement: the assets to return, the money once it is settled. `null` when none. */
export const getMyFnf = () => api.get(`${FNF}/mine`).then((res) => res.data?.item ?? null);

/**
 * The resignation letter, read through the API (its stored address is private): the share sheet on a phone, a
 * download in the browser preview.
 */
export async function openResignationLetter(id, fallbackName = 'resignation-letter') {
  let res;
  try {
    res = await api.get(path(REQUESTS, id, 'letter'), { responseType: 'arraybuffer' });
  } catch (error) {
    throw readByteError(error);
  }
  const type = String(res.headers?.['content-type'] || 'application/octet-stream').split(';')[0].trim();
  await saveBytes(res.data, fileName(res, fallbackName), type);
}

/* ------------------------------------------------------------------ approvals */

/**
 * The step being decided goes with the decision: the server answers 409 when the request has moved on.
 * `last_working_day` is read on the final approval only (the requested date when left out). `email_subject` /
 * `email_message`: the mail to the employee, as the approver wrote or edited it.
 */
export const approveResignation = (id, { step, remarks, last_working_day, email_subject, email_message }) =>
  api.post(path(REQUESTS, id, 'approve'), { step, remarks, last_working_day, email_subject, email_message }).then(data);

export const rejectResignation = (id, { step, remarks, email_subject, email_message }) =>
  api.post(path(REQUESTS, id, 'reject'), { step, remarks, email_subject, email_message }).then(data);

/** { configured, my_steps, steps: [{ key, label, order, roles: [name] }], tabs: { pending, history, all, fnf }, counts } */
export const getApprovalSummary = () => api.get(`${DESK}/summary`).then(data);

/** { tab: "pending" | "history" | "all", status?, step?, search?, page, page_size } → { items, total, page, page_size } */
export const listApprovalTab = (params) => api.get(DESK, { params }).then(data);

/** One request shown on any of the caller's tabs. */
export const getApprovalRequest = (id) => api.get(path(DESK, id)).then(data);

/** "All Requests" with its filters as a CSV file. Returns the file name. */
export async function exportApprovalRequests(params) {
  const res = await api.get(`${DESK}/export`, { params, responseType: 'text', transformResponse: (body) => body });
  const name = fileName(res, `resignation-requests-${new Date().toISOString().slice(0, 10)}.csv`);
  await saveText(String(res.data ?? ''), name, 'text/csv');
  return name;
}

/* ------------------------------------------------------------------ Full & Final */

/** { status?, search?, page, page_size } → { items, total, page, page_size, counts: { Draft, Settled } } */
export const listFnf = (params) => api.get(FNF, { params }).then(data);

/** The whole form: employee, resignation, earnings, deductions, assets, totals, settled, history, actions. */
export const getFnf = (id) => api.get(path(FNF, id)).then(data);

/** `{ earnings, deductions, email_subject?, email_message? }`: [{ key, label, amount, note }]. Returns the form. */
export const saveFnfLines = (id, body) => api.put(path(FNF, id, 'lines'), body).then(data);

/** `{ status: "Pending" | "Returned" | "Damaged" | "Lost", condition_on_return, recovery_amount, remarks }`. */
export const markFnfAsset = (id, itemId, body) =>
  api.put(`${path(FNF, id, 'assets')}/${encodeURIComponent(itemId)}`, body).then(data);

/** Work the automatic lines out again and add assets issued since. Returns the form. */
export const recalculateFnf = (id) => api.post(path(FNF, id, 'recalculate')).then(data);

/** `{ payment_reference, payment_date, remarks, email_subject, email_message }`. Returns the form. */
export const settleFnf = (id, body) => api.post(path(FNF, id, 'settle'), body).then(data);
