import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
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