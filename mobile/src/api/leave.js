import { api } from '@/lib/api';
import { appendFile } from '@/lib/files';
/**
 * Leave — same endpoints and field mapping as the web app:
 *  - src/api/leave_request.js + features/leave/data/leaveRequestAdapter.js   (employee requests, /leave-requests)
 *  - src/api/leaveApi.js                                                      (balances, validation, /leave)
 *  - src/api/leave_approval.js + features/leave/data/leaveApprovalAdapter.js (manager / HR approvals)
 */
const PAGE_SIZE = 100;
const clean = (v) => String(v ?? '').trim();
const unwrap = (data) => (data?.data != null ? data.data : data);
function readItems(data) {
  const d = unwrap(data);
  if (Array.isArray(d)) return d;
  for (const key of ['items', 'results', 'applications', 'leave_types', 'reason_categories', 'team_members']) {
    if (Array.isArray(d?.[key])) return d[key];
  }
  return [];
}
const statusLabel = (s) => {
  const v = clean(s).toLowerCase();
  return v ? v[0].toUpperCase() + v.slice(1) : '';
};
const optionName = (o) => (typeof o === 'string' ? o : (o?.label ?? o?.name ?? o?.value ?? o?.full_name ?? ''));
export function leaveFromApi(r = {}) {
  const docs = Array.isArray(r.supporting_documents) ? r.supporting_documents : [];
  return {
    id: r.request_id ?? String(r.id ?? ''),
    apiId: r.id ?? r.request_id,
    leaveType: r.leave_type?.name ?? r.leave_type ?? '',
    from: r.from_date ?? '',
    to: r.to_date ?? '',
    days: Number(r.days ?? 0),
    dayPart: r.day_part_label ?? r.day_part ?? '',
    reasonCategory: r.reason_category?.label ?? r.reason_category?.value ?? r.reason_category ?? '',
    description: r.description ?? '',
    contactDuringLeave: r.contact_during_leave ?? '',
    locationDuringLeave: r.location_during_leave ?? '',
    handoverTo: r.handover_to?.name ?? r.handover_to ?? '',
    handoverNotes: r.handover_notes ?? '',
    appliedOn: r.applied_on ?? '',
    status: statusLabel(r.status),
    decisionReason: r.decision_reason ?? '',
    decidedBy: r.decided_by?.name ?? r.decided_by ?? '',
    decidedOn: r.decided_on ?? '',
    documents: docs.map((d) => d?.document_name ?? d?.name ?? '').filter(Boolean),
    // Name + link of each supporting document, so it can be opened.
    files: docs
      .map((d) => ({ name: d?.document_name ?? d?.name ?? '', url: d?.file_url ?? '' }))
      .filter((f) => f.name),
    canCancel: Boolean(r.actions?.can_cancel),
    // Where each approval step stands: approved / rejected (by whom, when), pending, or skipped. Empty from a server
    // that does not send `approval_steps` yet.
    approvalSteps: approvalStepsOf(r.approval_steps),
    // Set when this request is one part of a clubbed leave (CL + EL + LOP), as in the web.
    ...clubbingFields(r.clubbing),
  };
}
/**
 * A request's `approval_steps`: each step's own outcome, who approved or rejected it ("you" in the approvals lists),
 * when, and their remark; a pending step names who it is pending with (any one of them decides it).
 */
export const approvalStepsOf = (steps) =>
  (Array.isArray(steps) ? steps : []).map((s) => ({
    key: s?.key ?? '',
    label: s?.label ?? '',
    status: s?.status ?? '',
    by: s?.decided_by ?? '',
    on: s?.decided_on ?? '',
    remarks: s?.remarks ?? '',
    pendingWith: Array.isArray(s?.pending_with) ? s.pending_with.filter(Boolean) : [],
    byYou: Boolean(s?.by_you),
  }));
/** "A", "A or B", "A, B or C". */
export const namesText = (names = []) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const clubbingPart = (p = {}) => ({
  requestId: p.request_id ?? '',
  leaveType: p.leave_type ?? '',
  code: p.code ?? '',
  paid: p.paid !== false,
  days: num(p.days),
  from: p.from_date ?? '',
  to: p.to_date ?? '',
});
/** The split of a clubbed leave, e.g. { summary: '3 CL + 2 EL + 1 LOP', parts: [...] } (null when not clubbed). */
export function clubbingFromApi(c) {
  if (!c || typeof c !== 'object' || !Array.isArray(c.parts)) return null;
  return {
    requestedLeaveType: c.requested_leave_type ?? '',
    totalDays: num(c.total_days),
    summary: c.summary ?? '',
    parts: c.parts.map(clubbingPart),
  };
}
// `clubbing` is the structured split; `deductedAs` is the same as one readable line (web leaveRequestAdapter).
function clubbingFields(raw) {
  const clubbing = clubbingFromApi(raw);
  if (!clubbing) return {};
  const ids = clubbing.parts
    .map((p) => p.requestId)
    .filter(Boolean)
    .join(', ');
  return {
    clubbing,
    deductedAs: `${clubbing.summary} — ${clubbing.totalDays} day(s) applied as ${clubbing.requestedLeaveType}${ids ? ` (${ids})` : ''}`,
  };
}
/** GET /leave-requests/clubbing — CL / EL clubbing position: Casual Leave first, then Earned Leave, then Loss of Pay. */
export async function loadMyClubbing() {
  const { data } = await api.get('/leave-requests/clubbing');
  const d = unwrap(data) ?? {};
  return {
    enabled: Boolean(d.enabled),
    rule: d.rule ?? '',
    note: d.note ?? '',
    order: (Array.isArray(d.order) ? d.order : []).map((b) => ({
      code: b.code ?? '',
      leaveType: b.leave_type ?? '',
      total: num(b.total),
      used: num(b.used),
      pending: num(b.pending),
      remaining: num(b.remaining),
    })),
    lopUsed: num(d.lop_used),
    lopPending: num(d.lop_pending),
    lopAvailable: d.lop_available !== false,
    // the unpaid type extra days go to: Loss of Pay, or the company's Leave Without Pay
    lopLeaveType: d.lop_leave_type ?? '',
  };
}
/** GET /leave-requests/clubbing/preview — how the selected dates would be deducted (nothing is saved). Throws when the leave cannot be applied. */
export async function previewLeaveClubbing({ leaveType, from, to, dayPart }) {
  const { data } = await api.get('/leave-requests/clubbing/preview', {
    params: { leave_type: clean(leaveType), from_date: from, to_date: to, day_part: dayPartToApi(dayPart) },
  });
  const d = unwrap(data) ?? {};
  return {
    days: num(d.days),
    clubbed: Boolean(d.clubbed),
    summary: d.summary ?? '',
    lopDays: num(d.lop_days),
    parts: (Array.isArray(d.parts) ? d.parts : []).map(clubbingPart),
    // false when these dates cannot be applied for; `message` says why (shown as a note, not an error)
    canApply: d.can_apply !== false,
    // more days at a time than the type allows: fine with a supporting document, so the form asks for one
    needsDocument: Boolean(d.needs_document),
    message: d.message ?? '',
  };
}
/** GET /leave-requests — the logged-in employee's own requests, every page (newest first, up to 1,000). */
/**
 * A clubbed leave (e.g. 3 CL + 2 EL + 1 LOP) is stored as one request per leave type, but it is approved, rejected,
 * withdrawn and cancelled as one leave - so its parts are shown as one row: the requested leave type, the whole date
 * range and the total days, with `clubParts` listing the parts. Parts in different statuses stay apart.
 * Same as the web mergeClubbed (leaveRequestAdapter).
 */
export function mergeClubbed(rows) {
  const groups = new Map();
  const out = [];
  for (const r of rows) {
    const parts = r?.clubbing?.parts ?? [];
    const key = parts.length > 1 ? parts[0].requestId : '';
    if (!key) {
      out.push(r);
      continue;
    }
    if (!groups.has(key)) {
      groups.set(key, []);
      out.push({ __group: key });
    }
    groups.get(key).push(r);
  }
  return out.flatMap((r) => {
    if (!r.__group) return [r];
    const group = groups.get(r.__group);
    if (new Set(group.map((x) => x.status)).size > 1) return group;
    const c = group[0].clubbing;
    // the copy someone can act on (approve / reject / withdraw) carries the actions for the whole leave
    const lead = group.find((x) => x.canApprove || x.canReject || x.canCancel) ?? group[0];
    const dates = c.parts
      .flatMap((p) => [p.from, p.to])
      .filter(Boolean)
      .sort();
    return [
      {
        ...lead,
        id: c.parts[0].requestId || lead.id,
        // every leave type of the leave, e.g. "Casual Leave + Earned Leave + Leave Without Pay"
        leaveType:
          [...new Set(c.parts.map((p) => p.leaveType).filter(Boolean))].join(' + ') || c.requestedLeaveType || lead.leaveType,
        from: dates[0] ?? lead.from,
        to: dates[dates.length - 1] ?? lead.to,
        days: c.totalDays,
        clubParts: c.parts,
      },
    ];
  });
}
async function loadMyLeaveRequests() {
  const all = [];
  for (let page = 1; page <= 10; page += 1) {
    const { data } = await api.get('/leave-requests', { params: { page, page_size: PAGE_SIZE } });
    const items = readItems(data);
    all.push(...items);
    if (!unwrap(data)?.has_next || items.length < PAGE_SIZE) break;
  }
  return all.filter((r) => r && typeof r === 'object').map(leaveFromApi);
}
/** GET /leave-requests — the employee's own requests, a clubbed leave as one row. */
export async function listMyLeaveRequests() {
  return mergeClubbed(await loadMyLeaveRequests());
}
/** GET /leave-requests/{id} — a part of a clubbed leave comes back as the whole leave (its parts merged). */
export async function getMyLeaveRequest(id) {
  const { data } = await api.get(`/leave-requests/${encodeURIComponent(String(id))}`);
  const one = leaveFromApi(unwrap(data));
  const ids = new Set((one.clubbing?.parts ?? []).map((p) => p.requestId).filter(Boolean));
  if (ids.size < 2) return one;
  const others = (await loadMyLeaveRequests().catch(() => [])).filter((r) => ids.has(r.id) && r.id !== one.id);
  const merged = mergeClubbed([one, ...others]);
  return merged.length === 1 ? merged[0] : one;
}
/** POST /leave-requests/{id}/withdraw  body { remarks } — only a Pending request can be withdrawn. */
export async function withdrawLeaveRequest(id, remarks) {
  const { data } = await api.post(`/leave-requests/${encodeURIComponent(String(id))}/withdraw`, {
    remarks: clean(remarks),
  });
  return leaveFromApi(unwrap(data));
}
/** GET /leave-requests/leave-types — active leave types the company admin created. */
export async function loadEmployeeLeaveTypes() {
  const { data } = await api.get('/leave-requests/leave-types', {
    params: { active: true, page: 1, page_size: 100 },
  });
  const seen = new Set();
  const num = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));
  return readItems(data)
    .map((o) => {
      if (typeof o === 'string') {
        return {
          id: clean(o),
          name: clean(o),
          code: '',
          paid: null,
          annual: null,
          leaveBalance: null,
          maxConsecutive: 0,
          attachmentAfterDays: 0,
          active: true,
        };
      }
      const annual = num(o?.annual_days ?? o?.annual);
      const balance = num(o?.leave_balance);
      const maxConsecutive = Number(o?.max_consecutive);
      const attachAfter = Number(o?.attachment_after_days);
      return {
        id: clean(o?.id ?? o?.code ?? optionName(o)),
        name: clean(optionName(o)),
        code: clean(o?.code),
        paid: o?.paid_leave ?? o?.paid ?? null,
        annual: Number.isFinite(annual) ? annual : null,
        leaveBalance: Number.isFinite(balance) ? balance : null,
        maxConsecutive: Number.isFinite(maxConsecutive) ? maxConsecutive : 0,
        attachmentAfterDays: Number.isFinite(attachAfter) ? attachAfter : 0,
        active: o?.active,
      };
    })
    .filter((t) => {
      if (!t.name || t.active === false) return false;
      const key = t.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
/** GET /leave-requests/reason-categories */
export async function loadReasonCategories() {
  const { data } = await api.get('/leave-requests/reason-categories');
  return readItems(data)
    .map((o) =>
      typeof o === 'string'
        ? { value: clean(o), label: clean(o) }
        : { value: clean(o?.value ?? o?.code ?? o?.name ?? o?.label), label: clean(o?.label ?? o?.name ?? o?.value) },
    )
    .filter((o) => o.value && o.label);
}
/** GET /leave-requests/team-members — people for "Handover to". */
export async function loadTeamMembers() {
  const { data } = await api.get('/leave-requests/team-members');
  return readItems(data)
    .map((o) =>
      typeof o === 'string'
        ? { id: o, name: clean(o), designation: '' }
        : {
            id: String(o?.id ?? o?.employee_id ?? o?.value ?? optionName(o)),
            name: clean(o?.name ?? o?.full_name ?? o?.label ?? ''),
            designation: o?.designation ?? '',
          },
    )
    .filter((o) => o.name);
}
/** GET /leave/balances/me — per-type lines (type / leave_type / code, entitled|total, used, pending, available). */
export async function getMyBalances(year) {
  const { data } = await api.get('/leave/balances/me', { params: year ? { year } : {} });
  const d = data?.data ?? data;
  return Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : [];
}
export const DAY_PARTS = ['Full day', 'First half', 'Second half'];
const DAY_PART_API = {
  'full day': 'FULL_DAY',
  'first half': 'FIRST_HALF',
  'second half': 'SECOND_HALF',
};
export const dayPartToApi = (v) => DAY_PART_API[clean(v).toLowerCase()] ?? 'FULL_DAY';
/** Back-dated leave may start at most this many days ago (BACKDATED_LIMIT_DAYS on the server). */
export const BACKDATED_LIMIT_DAYS = 7;
/** GET /leave/flow — the company's two approval steps and the roles that do them ({ configured, my_steps, steps }). */
export async function getLeaveFlow() {
  const { data } = await api.get('/leave/flow');
  return data ?? null;
}
const COMPANY_ADMIN = 'Company admin';
/**
 * The approval steps as [{ key, label, who }], as the server applies them (same as web my-leave-data.js) — the same
 * for every employee, whether or not they hold a role themselves (nobody decides their own request):
 * - Master Data > Leave approval flow saved (`configured`): each step belongs to the roles the admin gave it; a step
 *   with no role is done by a company admin.
 * - not saved: the standard rules — the reporting manager, then the HR Manager.
 * `manager` is the reporting manager's name: undefined while unknown, null when the employee has none.
 */
export function flowSteps(flow, { manager } = {}) {
  const step = (k) => (flow?.steps ?? []).find((s) => s.key === k);
  const roles = (k) =>
    (step(k)?.roles ?? [])
      .map((r) => r.name)
      .filter(Boolean)
      .join(' / ');
  const who = (k, standard) => (flow?.configured ? roles(k) || COMPANY_ADMIN : standard);
  const firstStandard =
    manager === undefined ? 'Reporting manager' : manager ? `${manager}, reporting manager` : 'A manager or company admin';
  return [
    { key: 'first-approval', label: step('first-approval')?.label || 'First approval', who: who('first-approval', firstStandard) },
    { key: 'final-approval', label: step('final-approval')?.label || 'Final approval', who: who('final-approval', 'HR Manager') },
  ];
}
/** POST /leave-requests (multipart/form-data), same fields as the web form. */
export async function applyForLeave(form, files = []) {
  const fd = new FormData();
  fd.append('leave_type', clean(form.leaveType));
  fd.append('from_date', form.from);
  fd.append('to_date', form.to);
  fd.append('day_part', dayPartToApi(form.dayPart));
  fd.append('reason_category', clean(form.reasonCategory));
  fd.append('description', clean(form.description));
  if (clean(form.contactDuringLeave)) fd.append('contact_during_leave', clean(form.contactDuringLeave));
  if (clean(form.locationDuringLeave)) fd.append('location_during_leave', clean(form.locationDuringLeave));
  if (clean(form.handoverTo)) fd.append('handover_to_employee', clean(form.handoverTo));
  if (clean(form.handoverNotes)) fd.append('handover_notes', clean(form.handoverNotes));
  // a real file part on a phone and in the browser (on web the picked asset carries the browser File)
  files.forEach((f) => appendFile(fd, 'supporting_documents', f));
  const { data } = await api.post('/leave-requests', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  return leaveFromApi(unwrap(data));
}
const APPROVAL_BASE = { manager: '/leave-approvals', hr: '/hr-leave-approvals' };
export function approvalFromApi(r = {}, level = 'manager') {
  const attachments = Array.isArray(r.attachments) ? r.attachments : [];
  return {
    id: r.reference ?? String(r.id ?? ''),
    apiId: r.id ?? r.reference,
    employee: r.employee?.name ?? '',
    empCode: r.employee?.employee_code ?? '',
    department: r.employee?.department ?? '',
    designation: r.employee?.designation ?? '',
    leaveType: r.leave_type ?? '',
    from: r.from_date ?? '',
    to: r.to_date ?? '',
    days: Number(r.days ?? 0),
    available: Number.isFinite(Number(r.available)) && r.available !== null ? Number(r.available) : null,
    description: r.description ?? '',
    documents: attachments.map((a) => a?.document_name).filter(Boolean),
    files: attachments
      .map((a) => ({ name: a?.document_name ?? '', url: a?.file_url ?? '' }))
      .filter((f) => f.name),
    status: r.status ?? '',
    statusLabel: r.status_label ?? '',
    stage: r.stage ?? '',
    level,
    statusNote: r.status_note ?? '',
    decisionReason: r.decision_reason ?? '',
    decidedOn: r.decided_on ? String(r.decided_on).slice(0, 10) : '',
    appliedOn: r.applied_on ?? '',
    // First and final approval apart: each step's own approver, decision, date and remark.
    approvalSteps: approvalStepsOf(r.approval_steps),
    // A part of a clubbed leave: the split, so the parts can be shown (and decided) as one leave.
    clubbing: clubbingFromApi(r.clubbing),
    canApprove: Boolean(r.actions?.can_approve),
    canReject: Boolean(r.actions?.can_reject),
    actionMessage: r.actions?.message ?? '',
  };
}
/**
 * Requests the user reviews from both steps (manager: /leave-approvals, HR Manager: /hr-leave-approvals).
 * A 403 from one list just means the user does not hold that step.
 */
export async function listLeaveApprovals(params = {}) {
  const query = { status: 'All', page: 1, page_size: PAGE_SIZE, ...params };
  const [mgr, hr] = await Promise.allSettled([
    api.get(APPROVAL_BASE.manager, { params: query }),
    api.get(APPROVAL_BASE.hr, { params: query }),
  ]);
  const denied = (r) => r.status === 'rejected' && r.reason?.response?.status === 403;
  if (mgr.status === 'rejected' && hr.status === 'rejected') {
    if (denied(mgr) && denied(hr)) return [];
    throw (denied(mgr) ? hr : mgr).reason;
  }
  const rows = new Map();
  const add = (result, level) => {
    if (result.status !== 'fulfilled') return;
    const body = result.value.data;
    const items = Array.isArray(body?.items) ? body.items : Array.isArray(body) ? body : [];
    items
      .filter((r) => r && typeof r === 'object')
      .map((r) => approvalFromApi(r, level))
      // The HR step only handles what the manager already approved.
      .filter((row) => !(level === 'hr' && row.status === 'Pending' && row.stage === 'manager'))
      .forEach((row) => {
        const key = String(row.apiId ?? row.id);
        const seen = rows.get(key);
        if (!seen || (!seen.canApprove && row.canApprove)) rows.set(key, row);
      });
  };
  add(mgr, 'manager');
  add(hr, 'hr');
  return mergeClubbed([...rows.values()]).sort(
    (a, b) => String(b.appliedOn).localeCompare(String(a.appliedOn)) || String(b.id).localeCompare(String(a.id)),
  );
}
/** POST {manager|hr base}/{id}/approve | /reject   body { remarks } — on the step the row belongs to. */
export async function decideLeaveApproval(row, action, remarks = '') {
  const base = APPROVAL_BASE[row.level];
  const { data } = await api.post(`${base}/${encodeURIComponent(String(row.apiId ?? row.id))}/${action}`, {
    remarks: clean(remarks),
  });
  return approvalFromApi(data, row.level);
}
