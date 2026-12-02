import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert, Platform } from 'react-native';
import { errorMessage } from '@/lib/api';
import { saveText } from '@/lib/files';
import { attachmentOf, attachmentStore, captureFiles, downloadAttachment } from '@/web/lib/attachments';

/** Same caps as the web attachment store: larger files are kept by name only, the oldest are dropped first. */
const MAX_FILE_BYTES = 1.5 * 1024 * 1024;
const MAX_FILES = 60;

/** Picks files, keeps their content like the web's captureFiles (so they can be opened later), returns the names. */
export async function pickAttachments() {
  const result = await DocumentPicker.getDocumentAsync({ multiple: true });
  if (result.canceled) return [];
  if (Platform.OS === 'web') return captureFiles(result.assets.map((a) => a.file).filter(Boolean));
  const entries = {};
  for (const a of result.assets) {
    const size = a.size ?? 0;
    const type = a.mimeType || 'application/octet-stream';
    let dataUrl = '';
    if (size <= MAX_FILE_BYTES) {
      try {
        dataUrl = `data:${type};base64,${await new File(a.uri).base64()}`;
      } catch {
        // unreadable: keep the name only
      }
    }
    entries[a.name] = { type, size, dataUrl, on: Date.now() };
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
  return result.assets.map((a) => a.name);
}

async function download(name, context) {
  if (Platform.OS === 'web') return downloadAttachment(name, `${context}\n${name}`);
  const data = attachmentOf(name)?.dataUrl;
  const safe = String(name).replace(/[/\\:*?"<>|]+/g, '_');
  if (!data) return saveText(`${context}\n${name}`, safe, 'text/plain');
  const file = new File(Paths.cache, safe);
  if (file.exists) file.delete();
  file.create();
  await file.write(data.slice(data.indexOf(',') + 1), { encoding: 'base64' });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  return Sharing.shareAsync(file.uri, { dialogTitle: name });
}

const fmtSize = (b) =>
  b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`;

/** The web attachment viewer: file details with a Download button. */
export function viewAttachment(name, context = '') {
  const file = attachmentOf(name);
  const details = [
    context,
    file ? `${fmtSize(file.size)} · uploaded ${new Date(file.on).toLocaleDateString('en-IN')}` : '',
    file?.dataUrl
      ? 'Use Download to open this file.'
      : 'Document preview (demo build): the original was uploaded in another session, so a placeholder is shown. In production the file is served from document storage.',
  ];
  Alert.alert(name, details.filter(Boolean).join('\n\n'), [
    { text: 'Close', style: 'cancel' },
    {
      text: 'Download',
      onPress: () => {
        Promise.resolve(download(name, context)).catch((e) =>
          Alert.alert('Download', errorMessage(e, 'The file could not be saved.')),
        );
      },
    },
  ]);
}
