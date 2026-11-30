/**
 * The browser-only parts of the web's export helpers, for the phone: files go to the share sheet, printable pages
 * become PDFs. The documents themselves are built by the copied web code (export-utils.js).
 */
import { Alert } from 'react-native';
import { printDocument } from '@/lib/export';
import { saveText } from '@/lib/files';

const failed = (title) => (e) => Alert.alert(title, e?.message || 'The file could not be created.');

export function saveFile(content, filename, mime) {
  const name = String(filename).replace(/[^\w.-]+/g, '-') || 'export';
  Promise.resolve(saveText(content, name, mime)).catch(failed('Export'));
}

/** Returns true like the web, which reports whether the print window opened. */
export function showDocument(html, title, landscape) {
  printDocument(html, title, { landscape }).catch(failed('PDF'));
  return true;
}
