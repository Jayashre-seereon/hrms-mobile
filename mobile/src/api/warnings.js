import { api } from '@/lib/api';
import { MULTIPART, appendFile, downloadFile, downloadPdf } from '@/lib/files';
/** The employee's own warnings — the same endpoints as the web app (src/api/warningApi.js, myWarningApi). */
const path = (id, action) => `/emp/warnings/${encodeURIComponent(id)}${action ? `/${action}` : ''}`;
const data = (res) => res.data;

/** { items, summary: { active, pending_acknowledgement, final } } */
export const getMyWarnings = () => api.get('/emp/warnings').then(data);
export const getMyWarning = (id) => api.get(path(id)).then(data);
export const acknowledgeWarning = (id, comment) => api.post(path(id, 'acknowledge'), { comment }).then(data);

/** `files`: as picked by pickPromotionFiles ({ uri, name, type, file }); PDF, JPG or PNG, up to 5 of 5 MB each. */
export function explainWarning(id, explanation, files) {
  const fd = new FormData();
  fd.append('explanation', explanation);
  files.forEach((f) => appendFile(fd, 'files', { ...f, mimeType: f.type }));
  return api.post(path(id, 'explanation'), fd, { ...MULTIPART, timeout: 180000 }).then(data);
}

export const openWarningLetter = (id) => downloadPdf(path(id, 'letter'), { fallbackName: `${id}.pdf` });
export const openWarningFile = (id, file) => downloadFile(path(id, `files/${encodeURIComponent(file.id)}`), file.file_name);
