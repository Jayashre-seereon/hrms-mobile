import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Alert } from 'react-native';
import { saveBytes, saveText } from '@/lib/files';
import { attachmentOf, attachmentStore } from '@/web/lib/attachments';

/* The phone's version of web lib/attachments.captureFiles / downloadAttachment (those need a browser). */
const MAX_FILE_BYTES = 1.5 * 1024 * 1024; // files above this are kept by name only
const MAX_FILES = 60; // oldest captured files are dropped first

async function dataUrlOf(asset, type) {
  if ((asset.size ?? 0) > MAX_FILE_BYTES) return '';
  if (asset.uri.startsWith('data:')) return asset.uri; // web preview
  try {
    return `data:${type};base64,${await new File(asset.uri).base64()}`;
  } catch {
    return '';
  }
}

async function capture(assets) {
  const entries = {};
  for (const a of assets) {
    const type = a.mimeType || 'application/octet-stream';
    entries[a.name] = { type, size: a.size ?? 0, dataUrl: await dataUrlOf(a, type), on: Date.now() };
  }
  attachmentStore.set((prev) => {
    const merged = { ...prev, ...entries };
    const names = Object.keys(merged);
    if (names.length > MAX_FILES)
      names
        .sort((a, b) => (merged[a].on ?? 0) - (merged[b].on ?? 0))
        .slice(0, names.length - MAX_FILES)
        .forEach((n) => delete merged[n]);
    return merged;
  });
  return assets.map((a) => a.name);
}

/** Opens the file picker and returns the chosen file names ([] when cancelled). */
export async function pickFiles({ multiple = false } = {}) {
  try {
    const result = await DocumentPicker.getDocumentAsync({ multiple, copyToCacheDirectory: true });
    if (result.canceled) return [];
    return await capture(result.assets);
  } catch (e) {
    Alert.alert('Attach file', e?.message || 'The file could not be read.');
    return [];
  }
}

/** Shares the captured file; falls back to a text stub so the button always delivers a file. */
export async function downloadAttachment(name, fallbackText = '') {
  const file = attachmentOf(name);
  try {
    if (file?.dataUrl) {
      const binary = globalThis.atob(file.dataUrl.slice(file.dataUrl.indexOf(',') + 1));
      await saveBytes(Uint8Array.from(binary, (ch) => ch.charCodeAt(0)), name, file.type);
    } else {
      const text = fallbackText || `${name}\n\nDemo build: the original file was not captured on this device.`;
      await saveText(text, /\.txt$/i.test(name) ? name : `${name}.txt`, 'text/plain');
    }
  } catch (e) {
    Alert.alert('Download', e?.message || 'The file could not be saved.');
  }
}
