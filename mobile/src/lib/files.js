import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { api } from './api';
export const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };
const isWeb = Platform.OS === 'web';
/** Adds a picked file to a FormData. `asset`: { uri, name, mimeType, file? } (file = browser File on web). */
export function appendFile(fd, key, asset) {
  if (isWeb && asset.file) fd.append(key, asset.file, asset.name);
  else fd.append(key, { uri: asset.uri, name: asset.name, type: asset.mimeType || 'application/octet-stream' });
}
/** Saves bytes: share sheet on a phone, browser download on web. */
export async function saveBytes(bytes, filename, mimeType) {
  const name = filename.replace(/[/\\:*?"<>|]+/g, '_');
  if (isWeb) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    // Revoking at once cancels the download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(typeof bytes === 'string' ? bytes : new Uint8Array(bytes));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}
/** Saves a text file (CSV exports). */
export const saveText = (text, filename, mimeType) => saveBytes(text, filename, mimeType);

function bytesToText(buf) {
  try {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(buf);
  } catch {
    // fall through
  }
  const u8 = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u8.length; i += 1) s += String.fromCharCode(u8[i]);
  return s;
}

/**
 * GET a PDF through the api client (token refresh included) and save it with saveBytes: share sheet on a phone,
 * browser download on web. Saved under the server's file name, else `fallbackName`. Returns the file name.
 */
export async function downloadPdf(path, { params, fallbackName = 'document.pdf' } = {}) {
  let res;
  try {
    res = await api.get(path, { params, responseType: 'arraybuffer', headers: { Accept: 'application/pdf' } });
  } catch (error) {
    // The error body is an ArrayBuffer too — read the backend's `detail` out of it.
    const body = error?.response?.data;
    if (body && typeof body === 'object' && typeof body.byteLength === 'number') {
      try {
        error.response.data = JSON.parse(bytesToText(body));
      } catch {
        error.response.data = {};
      }
    }
    throw error;
  }
  const disposition = res.headers?.['content-disposition'] || '';
  const m = disposition.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
  const filename = decodeURIComponent(m?.[1] || m?.[2] || fallbackName);
  await saveBytes(res.data, filename, 'application/pdf');
  return filename;
}