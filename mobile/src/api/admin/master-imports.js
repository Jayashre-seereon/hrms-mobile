import { api } from '@/lib/api';
import { EXTRA_MASTERS } from '@/features/masters/extra-masters';
import { appendFile, MULTIPART, xlsxAsset } from '@/lib/files';
import { listMaster } from './masters';
/**
 * Excel import of departments and designations (web Department.jsx / Designation.jsx handleBulkFile).
 * Each importer takes the sheet rows and returns { created, total, errors }.
 */
export const DESIGNATION_TYPES = [
  { value: 'hr', label: 'HR' },
  { value: 'manager', label: 'Manager' },
  { value: 'ceo', label: 'CEO' },
];
/** Same rule as the web validateDesignationName. */
export function designationNameError(value) {
  const name = String(value ?? '').trim();
  if (!name) return 'Designation name is required.';
  if (name.length > 100) return 'Designation name exceeds 100 characters.';
  if (/\d/.test(name)) return 'Designation name cannot contain digits.';
  if (!/^\p{L}+(?: \p{L}+)*$/u.test(name))
    return 'Designation name can only contain letters and single spaces (no special characters).';
  if (!/^\p{Lu}/u.test(name)) return 'Designation name must start with an uppercase letter.';
  return '';
}
/** Designation year: empty or a whole number 0–99. */
export function designationYearError(value) {
  const s = String(value ?? '').trim();
  return s === '' || /^\d{1,2}$/.test(s) ? '' : 'Designation year must be a whole number of years between 0 and 99.';
}
/** Import errors: detail = { message, errors: [{ row, column, error }] }, a FastAPI list, or a string. */
function messagesOf(err) {
  const detail = err?.response?.data?.detail;
  const list = Array.isArray(detail) ? detail : detail?.errors;
  // The API's row numbers belong to the re-packed file, so only the column and the reason are shown.
  if (Array.isArray(list) && list.length)
    return list.map((e) =>
      typeof e === 'string' ? e : [e.column, e.error ?? e.msg ?? JSON.stringify(e)].filter(Boolean).join(' — '),
    );
  if (typeof detail === 'string') return [detail];
  return [detail?.message || err?.message || 'The import call failed.'];
}
async function upload(url, headers, rows, sheet, filename) {
  const fd = new FormData();
  appendFile(fd, 'file', await xlsxAsset([headers, ...rows], sheet, filename));
  return (await api.post(url, fd, { ...MULTIPART, timeout: 60000 })).data;
}
const text = (v) => String(v ?? '').trim();
const columnsOf = (rows, headers) => {
  const head = (rows[0] ?? []).map((h) => text(h).toLowerCase());
  return headers.map((h) => head.indexOf(h.toLowerCase()));
};
const missingError = (names) => ({
  created: 0,
  total: 0,
  errors: [`Missing column(s): ${names.join(', ')}. Use the template.`],
});
const DEPT_HEADERS = [
  'Department Grade',
  'Category',
  'Section Name',
  'Section Code',
  'Department Name',
  'Department Code',
];
/** The API is all-or-nothing per file, so each row goes as its own one-row file (web does the same). */
async function importDepartments(rows) {
  const cols = columnsOf(rows, DEPT_HEADERS);
  // Department Code is optional: the server generates it and ignores the column.
  const missing = DEPT_HEADERS.filter((h, i) => cols[i] === -1 && h !== 'Department Code');
  if (missing.length) return missingError(missing);
  const out = { created: 0, total: 0, errors: [] };
  for (let i = 1; i < rows.length; i += 1) {
    const values = cols.map((c) => (c === -1 ? '' : text(rows[i][c])));
    if (values.every((v) => !v)) continue;
    out.total += 1;
    try {
      await upload('/departments/import', DEPT_HEADERS, [values], 'Departments', 'departments.xlsx');
      out.created += 1;
    } catch (err) {
      out.errors.push(`Row ${i + 1}${values[4] ? ` (${values[4]})` : ''}: ${messagesOf(err).join('; ')}`);
      if (!err?.response) {
        out.errors.push('Import stopped: the server could not be reached.');
        break;
      }
    }
  }
  if (!out.total) out.errors.push('The file has no data rows.');
  return out;
}
const DESIG_HEADERS = [
  'Designation Name',
  'Designation Code',
  'Designation Year',
  'Department Name',
  'Designation Type',
];
/** Checked on the phone first; only the valid rows are sent, in one file. */
async function importDesignations(rows) {
  const cols = columnsOf(rows, DESIG_HEADERS);
  const missing = DESIG_HEADERS.filter((h, i) => cols[i] === -1 && (i === 0 || i === 2));
  if (missing.length) return missingError(missing);
  const [departments, existing] = await Promise.all([
    listMaster('/departments', { page: 1, page_size: 100 }, ['departments'], true),
    listMaster('/super-admin/designations', { page: 1, page_size: 200 }, ['designations'], true),
  ]);
  const deptByName = new Map(departments.map((d) => [text(d.department_name ?? d.name).toLowerCase(), d]));
  const keyOf = (name, dept) => `${text(name).toLowerCase()}|${text(dept).toLowerCase()}`;
  const seen = new Set(existing.map((d) => keyOf(d.designation_name ?? d.name, d.department_name)));
  const out = { created: 0, total: 0, errors: [] };
  const valid = [];
  rows.slice(1).forEach((row, i) => {
    const [name, code, year, dept, type] = cols.map((c) => (c === -1 ? '' : text(row[c])));
    if (![name, code, year, dept, type].some(Boolean)) return;
    out.total += 1;
    const found = dept ? deptByName.get(dept.toLowerCase()) : null;
    const kind = type.toLowerCase();
    const key = keyOf(name, dept);
    const problem =
      designationNameError(name) ||
      designationYearError(year) ||
      (dept && !found ? `Department "${dept}" does not exist.` : '') ||
      (kind && !DESIGNATION_TYPES.some((x) => x.value === kind) ? 'Designation Type must be hr, manager or ceo.' : '') ||
      (seen.has(key) ? `"${name}" already exists${dept ? ` in ${dept}` : ''}.` : '');
    if (problem) {
      out.errors.push(`Row ${i + 2}: ${problem}`);
      return;
    }
    seen.add(key);
    valid.push([
      name,
      code || null,
      year === '' ? null : Number(year),
      found ? text(found.department_name ?? found.name) : null,
      kind || null,
    ]);
  });
  if (!out.total) out.errors.push('The file has no data rows.');
  if (valid.length) {
    try {
      const url = '/super-admin/designations/import';
      const res = await upload(url, DESIG_HEADERS, valid, 'Designations', 'designations.xlsx');
      out.created = res?.created ?? valid.length;
    } catch (err) {
      out.errors.push(...messagesOf(err));
    }
  }
  return out;
}
/* ---------- leave types (web LeaveTypeBulkUploadDialog) ---------- */
const LEAVE_HEADERS = [
  'Name',
  'Code',
  'Annual days',
  'Credit',
  'Carry forward days',
  'Encashable',
  'Encash on',
  'Clubbable',
  'Max consecutive',
  'Attachment after days',
  'Approval chain',
  'Validity days',
  'Paid',
  'Applicable to',
  'Active',
];
const LEAVE_EXAMPLE = ['Casual Leave', 'CL', 12, 'Quarterly pro-rata', 0, 'No', 'Gross', 'Yes', 0, 0, 'Manager', 0, 'Yes', 'All', 'Yes'];
const LEAVE_MAX_ROWS = 500;
const headingKey = (v) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const yesNo = (v, fallback) => {
  const k = headingKey(v);
  if (!k) return fallback;
  if (['yes', 'true', '1', 'y'].includes(k)) return true;
  if (['no', 'false', '0', 'n'].includes(k)) return false;
  return null;
};
/** One sheet row → { values (leave type form), problems }. `get` reads a column by its heading. */
function leaveRow(get) {
  const problems = [];
  const number = (label) => {
    const raw = text(get(label));
    const v = raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(v) || v < 0) problems.push(`${label} must be a non-negative number`);
    return v;
  };
  const flag = (label, fallback) => {
    const v = yesNo(get(label), fallback);
    if (v === null) problems.push(`${label} must be Yes or No`);
    return v;
  };
  const name = text(get('Name'));
  if (!name) problems.push('Name is required');
  const values = {
    name,
    code: text(get('Code')),
    annual_days: number('Annual days'),
    credit: text(get('Credit')) || 'Quarterly pro-rata',
    max_carry_forward: number('Carry forward days'),
    encashable_at_year_end: flag('Encashable', false),
    encash_on: text(get('Encash on')) || 'Gross',
    clubbable: flag('Clubbable', true),
    max_consecutive: number('Max consecutive'),
    attachment_after_days: number('Attachment after days'),
    approval_chain: text(get('Approval chain')) || 'Manager',
    validity_days: number('Validity days'),
    paid_leave: flag('Paid', true),
    applicable_to: text(get('Applicable to')) || 'All',
    active: flag('Active', true),
  };
  return { values, problems };
}
/** The whole file is checked first: nothing is created while any row is wrong. Stops at the first server error. */
async function importLeaveTypes(rows) {
  const head = (rows[0] ?? []).map(headingKey);
  const missing = LEAVE_HEADERS.filter((h) => !head.includes(headingKey(h)));
  if (missing.length) return missingError(missing);
  const out = { created: 0, total: 0, errors: [] };
  const seen = new Set();
  const ready = [];
  rows.slice(1).forEach((row, i) => {
    if (row.every((v) => !text(v))) return;
    out.total += 1;
    const { values, problems } = leaveRow((label) => row[head.indexOf(headingKey(label))]);
    const key = values.name.toLowerCase();
    if (key && seen.has(key)) problems.push('Duplicate leave type name in this file');
    seen.add(key);
    if (problems.length) out.errors.push(`Row ${i + 2}: ${problems.join('; ')}`);
    else ready.push({ line: i + 2, values });
  });
  if (!out.total) out.errors.push('The file has no data rows.');
  if (out.total > LEAVE_MAX_ROWS) out.errors.push(`Maximum ${LEAVE_MAX_ROWS} rows per upload.`);
  if (out.errors.length) return out;
  const { toPayload } = EXTRA_MASTERS.find((m) => m.key === 'leave-types');
  for (const { line, values } of ready) {
    try {
      await api.post('/leave-types', toPayload(values));
      out.created += 1;
    } catch (err) {
      out.errors.push(`Upload stopped at row ${line} (${values.name}): ${messagesOf(err).join('; ')}`);
      break;
    }
  }
  return out;
}
export const MASTER_IMPORTS = {
  'leave-types': {
    title: 'Bulk upload leave types',
    sheet: 'Leave Types',
    headers: LEAVE_HEADERS,
    examples: [LEAVE_EXAMPLE],
    notes: [
      'One leave type per row; replace the sample row.',
      'Encashable, Clubbable, Paid and Active: Yes or No.',
      'Nothing is uploaded while any row has an error.',
    ],
    run: importLeaveTypes,
  },
  departments: {
    title: 'Import departments',
    sheet: 'Departments',
    headers: DEPT_HEADERS,
    notes: ['Grade, category and section must already exist.', 'Department Code may stay empty: the server generates it.'],
    run: importDepartments,
  },
  designations: {
    title: 'Import designations',
    sheet: 'Designations',
    headers: DESIG_HEADERS,
    notes: [
      'Designation Name: letters and spaces only, starting with a capital letter.',
      'Designation Year: whole number 0–99, or empty.',
      'Department Name: must match an existing department, or empty.',
      'Designation Type: hr, manager or ceo, or empty.',
    ],
    run: importDesignations,
  },
};
