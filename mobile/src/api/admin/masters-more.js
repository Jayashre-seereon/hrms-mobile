import { api } from '@/lib/api';
import { appendFile, MULTIPART, saveBytes } from '@/lib/files';
import { rowsOf, unwrap } from './common';
const t = (v) => String(v ?? '').trim();
const enc = (v) => encodeURIComponent(String(v));
/* ---------- workday configuration (web createWorkdayConfigApi) ---------- */
const WORKDAY = '/attendance/workday-configurations';
export const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
export const WEEKS = 5;
/** API working_rules → { monday: [5 booleans], … }. One value = all five weeks; missing weeks = off. */
export const rulesToMatrix = (rules) =>
  Object.fromEntries(
    WEEKDAYS.map((d) => {
      const a = Array.isArray(rules?.[d]) ? rules[d] : [];
      return [d, Array.from({ length: WEEKS }, (_, i) => Boolean(a.length === 1 ? a[0] : a[i]))];
    }),
  );
/** Monday–Friday, the web's starting point while nothing is saved. */
export const defaultMatrix = () =>
  Object.fromEntries(WEEKDAYS.map((d, i) => [d, Array.from({ length: WEEKS }, () => i < 5)]));
/** The most recently updated configuration, or null when none is saved. */
export async function loadWorkdayConfig() {
  const rows = rowsOf((await api.get(WORKDAY)).data, 'data').filter((r) => r && typeof r === 'object');
  const stamp = (r) => Date.parse(r.updated_at ?? r.created_at ?? '') || 0;
  const latest = [...rows].sort((a, b) => stamp(b) - stamp(a))[0];
  return latest ? { id: latest.id, matrix: rulesToMatrix(latest.working_rules) } : null;
}
/** POST is an upsert for the caller's scope. */
export const saveWorkdayConfig = async (matrix) => unwrap((await api.post(WORKDAY, { working_rules: matrix })).data);
/* ---------- policies & circulars (web createPolicyCircularApi) ---------- */
const POLICY = '/documents/policies-circulars';
export const POLICY_EXTENSIONS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf'];
export const POLICY_MAX_MB = 10;
export const policyFromApi = (r = {}) => ({
  id: String(r.id ?? ''),
  code: r.code ?? '',
  name: r.document_name ?? r.name ?? '',
  category: (r.category && typeof r.category === 'object' ? r.category.name : r.category) ?? r.category_name ?? '',
  effectiveDate: String(r.effective_date ?? '').slice(0, 10),
  description: r.description ?? '',
  file: r.original_file_name ?? r.file_name ?? r.document_file_name ?? '',
});
export async function listPolicies() {
  const all = [];
  for (let page = 1; page <= 50; page += 1) {
    const { data } = await api.get(POLICY, { params: { page, page_size: 100 } });
    const rows = rowsOf(data, 'data');
    all.push(...rows);
    if (rows.length < 100) break;
  }
  return all.map(policyFromApi);
}
export const getPolicy = async (id) => policyFromApi(unwrap((await api.get(`${POLICY}/${enc(id)}`)).data));
export const listPolicyCategories = async () =>
  rowsOf((await api.get(`${POLICY}/categories`)).data, 'categories')
    .map((x) => (typeof x === 'string' ? x : x?.name))
    .filter(Boolean);
/** Multipart. The backend's file field is `document_file`; leaving it out on edit keeps the stored file. */
function policyForm(p) {
  const fd = new FormData();
  fd.append('document_name', t(p.name));
  fd.append('category', t(p.category));
  if (p.effectiveDate) fd.append('effective_date', p.effectiveDate);
  fd.append('description', t(p.description));
  if (p.asset) appendFile(fd, 'document_file', p.asset);
  return fd;
}
export const savePolicy = async (id, p) =>
  id
    ? (await api.put(`${POLICY}/${enc(id)}`, policyForm(p), MULTIPART)).data
    : (await api.post(POLICY, policyForm(p), MULTIPART)).data;
export const deletePolicy = async (id) => (await api.delete(`${POLICY}/${enc(id)}`)).data;
export async function downloadPolicy(p) {
  const res = await api.get(`${POLICY}/${enc(p.id)}/download`, { responseType: 'arraybuffer' });
  await saveBytes(res.data, p.file || p.name || 'document', res.headers?.['content-type'] || 'application/octet-stream');
}
/* ---------- about company (web api/about_company.js) ---------- */
const ABOUT = '/recruitment/about-company';
/** null while nothing is saved (404). */
export async function getAboutCompany() {
  try {
    return unwrap((await api.get(ABOUT)).data) ?? null;
  } catch (err) {
    if (err?.response?.status === 404) return null;
    throw err;
  }
}
export const saveAboutCompany = async ({ mission, size, industry }) =>
  (await api.post(ABOUT, { mission: t(mission), company_size: t(size), industry: t(industry) })).data;
