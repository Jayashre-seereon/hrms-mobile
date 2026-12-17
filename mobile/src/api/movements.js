import * as DocumentPicker from 'expo-document-picker';
import { Alert } from 'react-native';
import { api } from '@/lib/api';
import { appendFile, saveBytes } from '@/lib/files';
/**
 * My movements / promotions — same endpoints and bodies as the web app
 * (src/services/api/endpoints/promotions.js; features/employees/views/MyMovementsView.jsx).
 */
const BASE = '/cases/promotions';
const enc = (v) => encodeURIComponent(String(v));
const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };
/** Files: [{ uri, name, type }] (expo-document-picker assets) → FormData with repeated "files" parts. */
function filesForm(files) {
  const form = new FormData();
  // a real file part on a phone and in the browser (on web the picked asset carries the browser File)
  files.forEach((f) => appendFile(form, 'files', { ...f, mimeType: f.type }));
  return form;
}

/* ---------------- Employee self-service ---------------- */
export async function getMyMovements() {
  const { data } = await api.get('/emp/movements');
  return data ?? {};
}
export const acknowledgeMyPromotion = async (id) => (await api.post(`/emp/promotions/${enc(id)}/acknowledge`, {})).data;
export const queryMyPromotion = async (id, body) => (await api.post(`/emp/promotions/${enc(id)}/queries`, body)).data;
/** POST /cases/promotions/{id}/query-attachments (employee). Returns { attachments: [{ name, url, content_type }] }. */
export async function uploadQueryAttachments(id, files) {
  return (await api.post(`${BASE}/${enc(id)}/query-attachments`, filesForm(files), multipart)).data;
}

/* ---------------- Attachments ---------------- */
/** Files HR attached when issuing (history entries with action "ISSUED"). */
export const issuedAttachments = (p = {}) =>
  (Array.isArray(p.history) ? p.history : []).flatMap((h) =>
    h?.action === 'ISSUED' && Array.isArray(h?.details?.attachments) ? h.details.attachments : [],
  );
const safe = (s) => String(s ?? 'file').replace(/[^\w.-]+/g, '_');
const mimeOf = (name, fallback) => {
  const n = String(name).toLowerCase();
  if (n.endsWith('.pdf')) return 'application/pdf';
  if (n.endsWith('.png')) return 'image/png';
  if (n.endsWith('.jpg') || n.endsWith('.jpeg')) return 'image/jpeg';
  return fallback || 'application/octet-stream';
};
/**
 * GET /cases/promotions/{id}/query-attachments/{name}?url= — downloads a query / issue attachment with the
 * signed-in session and opens the share sheet (web: openQueryAttachment downloads the blob).
 */
export async function openPromotionAttachment(id, attachment) {
  const res = await api.get(`${BASE}/${enc(id)}/query-attachments/${enc(attachment.name)}`, {
    params: { url: attachment.url },
    responseType: 'arraybuffer',
    timeout: 120000,
  });
  // saveBytes: share sheet on a phone, browser download on web (expo-file-system alone fails on web).
  await saveBytes(res.data, safe(attachment.name), mimeOf(attachment.name, attachment.content_type));
  return attachment.name;
}
/**
 * Picks PDF / PNG / JPG files for promotion attachments (backend limit: 5 files, 5 MB each) and merges them with
 * the ones already picked. Returns the new list of { uri, name, type, size }.
 */
export async function pickPromotionFiles(current = []) {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/png', 'image/jpeg'],
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (res.canceled) return current;
  const picked = res.assets
    .filter((a) => !a.size || a.size <= 5 * 1024 * 1024)
    .map((a) => ({ uri: a.uri, name: a.name, type: a.mimeType ?? 'application/octet-stream', size: a.size, file: a.file }));
  const merged = [...current, ...picked.filter((f) => !current.some((c) => c.name === f.name && c.size === f.size))];
  if (picked.length < res.assets.length || merged.length > 5)
    Alert.alert('Attachments', 'Up to 5 files, 5 MB each (PDF, PNG, JPG). Some files were skipped.');
  return merged.slice(0, 5);
}
