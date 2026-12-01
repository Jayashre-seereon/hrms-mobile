import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import * as XLSX from 'xlsx';
/** Helpers for picking, uploading and saving files (native + Expo web preview). */
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };
/** .xlsx and .xls, for the document picker. */
export const EXCEL_MIMES = [XLSX_MIME, 'application/vnd.ms-excel'];
const isWeb = Platform.OS === 'web';
/** Adds a picked file to a FormData. `asset`: { uri, name, mimeType, file? } (file = browser File on web). */
export function appendFile(fd, key, asset) {
  if (isWeb && asset.file) fd.append(key, asset.file, asset.name);
  else fd.append(key, { uri: asset.uri, name: asset.name, type: asset.mimeType || 'application/octet-stream' });
}
/** First sheet of a picked Excel file as rows of cells. `cellDates`: date cells come back as Date objects. */
export async function readXlsxRows(asset, { cellDates = false } = {}) {
  const bytes = isWeb && asset.file ? new Uint8Array(await asset.file.arrayBuffer()) : null;
  const base64 = bytes ? null : await new File(asset.uri).base64();
  // A real Excel file starts with "PK" (.xlsx) or D0 CF 11 E0 (.xls); anything else was only renamed.
  const excel = bytes
    ? (bytes[0] === 0x50 && bytes[1] === 0x4b) || (bytes[0] === 0xd0 && bytes[1] === 0xcf)
    : /^(UEs|0M8R)/.test(base64);
  if (!excel) throw new Error('This is not a valid Excel file. Please upload a .xlsx or .xls file');
  const book = bytes
    ? XLSX.read(bytes, { type: 'array', cellDates })
    : XLSX.read(base64, { type: 'base64', cellDates });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet) throw new Error('The Excel workbook has no worksheets.');
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: true });
}
function workbookOf(rows, sheetName) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), sheetName);
  return book;
}
/** Builds an .xlsx from rows and returns it as an uploadable asset for appendFile(). */
export async function xlsxAsset(rows, sheetName, name) {
  const book = workbookOf(rows, sheetName);
  if (isWeb) {
    const bytes = XLSX.write(book, { type: 'array', bookType: 'xlsx' });
    return { name, mimeType: XLSX_MIME, file: new Blob([bytes], { type: XLSX_MIME }) };
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(XLSX.write(book, { type: 'base64', bookType: 'xlsx' }), { encoding: 'base64' });
  return { uri: file.uri, name, mimeType: XLSX_MIME };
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
/** Saves rows as an .xlsx (import templates). */
export const saveXlsx = (rows, sheetName, filename) =>
  saveBytes(XLSX.write(workbookOf(rows, sheetName), { type: 'array', bookType: 'xlsx' }), filename, XLSX_MIME);
