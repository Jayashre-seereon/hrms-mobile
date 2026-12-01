/** Excel sheet of holidays — the checks of the web HolidayBulkUploadDialog (validateRows, groupIntoCalendars). */
import { readXlsxRows } from '@/lib/files';
import { HOLIDAY_PAY_TYPES, HOLIDAY_TYPES } from './masters-extra';

export const HOLIDAY_COLUMNS = ['Holiday Title', 'Type', 'Year', 'Leave Category', 'Holiday Date', 'Holiday Name'];
const ALIASES = { 'Holiday Date': ['date'] };
const MAX_ROWS = 2000;
const keyOf = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
const text = (v) => String(v ?? '').trim();

/** Ignores case and spacing; a part of at least 4 letters is enough ("state", "restricted"). */
function matchOption(value, options) {
  const v = keyOf(value);
  if (!v) return null;
  return options.find((o) => keyOf(o) === v) ?? options.find((o) => v.length >= 4 && keyOf(o).includes(v)) ?? null;
}
const pad = (n) => String(n).padStart(2, '0');
function validYmd(y, m, d) {
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
}
/** A real Excel date, 2026-01-26, 26-01-2026, 26/01/2026 or 26.01.2026 → "2026-01-26". */
function normalizeDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    // +12h keeps the calendar day whatever time zone the cell was read in.
    const d = new Date(value.getTime() + 12 * 60 * 60 * 1000);
    return validYmd(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  const s = text(value);
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  return m ? validYmd(Number(m[3]), Number(m[2]), Number(m[1])) : null; // day first (India)
}

/** Rows of the sheet with their problems; with a short column list only those columns are required to exist. */
export async function readHolidayExcel(asset, required = HOLIDAY_COLUMNS) {
  const sheet = await readXlsxRows(asset, { cellDates: true });
  const head = (sheet[0] ?? []).map(keyOf);
  const columnOf = (label) =>
    [keyOf(label), ...(ALIASES[label] ?? [])].map((k) => head.indexOf(k)).find((i) => i >= 0) ?? -1;
  const rows = sheet
    .map((cells, i) => ({ cells, rowNo: i + 1 }))
    .slice(1)
    .filter((r) => r.cells.some((v) => text(v)));
  if (!rows.length) throw new Error('No data rows found in the first sheet');
  const missing = required.filter((c) => columnOf(c) < 0);
  if (missing.length) throw new Error(`Missing column(s) in row 1: ${missing.join(', ')}`);
  if (rows.length > MAX_ROWS) throw new Error(`Maximum ${MAX_ROWS} rows per upload`);
  const seen = new Map();
  return rows.map(({ cells, rowNo }) => {
    const get = (label) => cells[columnOf(label)];
    const errors = [];
    const title = text(get('Holiday Title'));
    const type = matchOption(get('Type'), HOLIDAY_TYPES);
    const year = Number(text(get('Year')));
    const payType = matchOption(get('Leave Category'), HOLIDAY_PAY_TYPES);
    const date = normalizeDate(get('Holiday Date'));
    const name = text(get('Holiday Name'));
    if (!title) errors.push('Holiday title is required');
    if (!type) errors.push(`Type must be one of: ${HOLIDAY_TYPES.join(', ')}`);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) errors.push('Year is invalid');
    if (!payType) errors.push('Leave category must be Paid or Unpaid');
    if (!date) errors.push('Holiday date is invalid (use YYYY-MM-DD or DD-MM-YYYY)');
    if (!name) errors.push('Holiday name is required');
    if (date && Number.isInteger(year) && !date.startsWith(`${year}-`)) errors.push(`Holiday date is not in ${year}`);
    if (title && Number.isInteger(year)) {
      const key = `${title.toLowerCase()}|${year}`;
      const group = seen.get(key);
      if (!group) seen.set(key, { type, payType, dates: new Set(date ? [date] : []) });
      else {
        if (type && group.type && type !== group.type) errors.push(`Type differs from earlier rows of "${title}"`);
        if (payType && group.payType && payType !== group.payType)
          errors.push(`Leave category differs from earlier rows of "${title}"`);
        if (date && group.dates.has(date)) errors.push('Same date listed twice in this calendar');
        if (date) group.dates.add(date);
      }
    }
    return { rowNo, title, type, year, payType, date, name, errors };
  });
}

/** How many calendars the valid rows make (one per Holiday Title + Year). */
export const calendarCount = (rows) =>
  new Set(rows.filter((r) => !r.errors.length).map((r) => `${r.title.toLowerCase()}|${r.year}`)).size;
