import { api } from '@/lib/api';
import { downloadPdf } from '@/lib/files';
/**
 * Assets — the same endpoints as the web app (src/api/assetAssignmentApi.js):
 *  - /assets/register/mine         the assets assigned to the signed-in employee
 *  - /assets/assignment-requests   asset requests and assignments with their three approval steps, and the returns
 *  - /assets/flow                  which role does each step, and the caller's own steps
 * Every answer is used as the server sends it (the web reads the same fields).
 */
const REQUESTS = '/assets/assignment-requests';
const path = (id, action) => `${REQUESTS}/${encodeURIComponent(id)}/${action}`;
const data = (res) => res.data;

/** { configured, my_steps, steps: [{ key, label, order, roles: [{ id, name }] }] } */
export const getAssetFlow = () => api.get('/assets/flow').then(data);

/** Assets the employee holds: finally approved and not yet returned. */
export const getMyAssets = () => api.get('/assets/register/mine').then((res) => res.data?.items ?? []);

/** The employee's own requests for an asset, newest first, each with its approval steps and `actions`. */
export const getMyAssetRequests = () => api.get(`${REQUESTS}/mine`).then((res) => res.data?.items ?? []);

/** { asset_types: [{ id, name, category }], on_notice, notice_message } */
export const getMyAssetTypes = () => api.get(`${REQUESTS}/mine/types`).then(data);

/** `{ asset_type_id, reason, urgency, needed_by, purpose, duration, specifications }` */
export const requestAsset = (body) => api.post(`${REQUESTS}/mine`, body).then(data);

/** { status?, returns?, search?, page, page_size } → { items, total, page, page_size, counts, return_requests } */
export const listAssetRequests = (params) => api.get(REQUESTS, { params }).then(data);

/** The step being decided goes with the decision: the server answers 409 when the request has moved on. */
export const approveAssetRequest = (id, body) => api.post(path(id, 'approve'), body).then(data);
export const rejectAssetRequest = (id, body) => api.post(path(id, 'reject'), body).then(data);
export const cancelAssetRequest = (id, body) => api.post(path(id, 'cancel'), body).then(data);

/** The holder hands the asset back; it stays in their name until the final approver accepts the return. */
export const returnMyAsset = (id, body) => api.post(path(id, 'return-request'), body).then(data);
/** The final approver: ask the holder to return, accept the return (`condition` Good | Damaged), or reject it. */
export const askAssetReturn = (id, body) => api.post(path(id, 'return-ask'), body).then(data);
export const acceptAssetReturn = (id, body) => api.post(path(id, 'return'), body).then(data);
export const rejectAssetReturn = (id, body) => api.post(path(id, 'return-reject'), body).then(data);

/** The Asset Handover Report (PDF) of an assigned asset. */
export const openHandover = (id, tag) =>
  downloadPdf(path(id, 'handover'), { fallbackName: `Asset_Handover_${String(tag).replace(/[^a-z0-9]+/gi, '_')}.pdf` });
