/* eslint-disable */
// Copied from hrms-frontenddev/src/features/employees/data/record-history.js by scripts/sync-web-logic.js. Do not edit here.
import '@/web/setup';
/**
 * Employee portal → My Profile → My record: the "Cases & Letters", "Timeline" and leave-balance lines, built from
 * GET /emp/movements, GET /me/record and GET /leave/balances/me. Pure functions with no imports, so the mobile app
 * copies this file as it is (hrms-mobile scripts/sync-web-logic.js).
 */

/** "SENT_TO_EMPLOYEE" → "Sent to employee"; text that is already readable ("Pending approval") stays as it is. */
export function statusWords(value) {
  const s = String(value ?? "").trim();
  if (!s) return "";
  if (!/_/.test(s) && s !== s.toUpperCase()) return s;
  const lower = s.replace(/_/g, " ").toLowerCase();
  return lower[0].toUpperCase() + lower.slice(1);
}

/** Sort key of a date ("2021-06-14") or a month ("2016-07", as previous jobs are stored). */
const time = (d) => {
  if (!d) return 0;
  const s = String(d).slice(0, 10);
  return new Date(`${/^\d{4}-\d{2}$/.test(s) ? `${s}-01` : s}T00:00:00`).getTime() || 0;
};
const newestFirst = (a, b) => time(b.date) - time(a.date);
const joinWith = (sep, ...parts) => parts.filter(Boolean).join(sep);
const dropped = (status) => /cancel|reject|withdraw/i.test(String(status ?? ""));
const transferTitle = (type) => {
  if (!type) return "Transfer";
  return /transfer/i.test(type) ? statusWords(type) : `${statusWords(type)} transfer`;
};

/**
 * Promotions, transfers and warnings issued to the employee, as one list, newest first:
 * { id, kind, date, dateLabel, title, detail, status }.
 */
export function caseItems(movements) {
  const m = movements ?? {};
  const promotions = (m.promotions ?? []).map((p) => ({
    id: `promotion-${p.id}`,
    kind: "Promotion",
    date: p.effective_from,
    dateLabel: "Effective",
    title: `Promotion to ${p.to_designation}`,
    detail: joinWith(" · ", p.letter_type, p.letter_ref),
    status: statusWords(p.status),
  }));
  const transfers = (m.transfers ?? []).map((t) => ({
    id: `transfer-${t.id}`,
    kind: "Transfer",
    date: t.effective_from,
    dateLabel: "Effective",
    title: transferTitle(t.type),
    detail: joinWith(" · ", t.new_designation && `New designation: ${t.new_designation}`, t.reason),
    status: statusWords(t.status),
  }));
  const warnings = (m.warnings ?? []).map((w) => ({
    id: `warning-${w.id}`,
    kind: "Warning",
    date: w.issued_on,
    dateLabel: "Issued",
    title: joinWith(" · ", statusWords(w.type) || "Warning", w.category),
    detail: joinWith(" · ", w.severity && `${statusWords(w.severity)} severity`, w.letter_ref),
    status: w.acknowledged ? "Acknowledged" : statusWords(w.status),
  }));
  return [...promotions, ...transfers, ...warnings].sort(newestFirst);
}

/**
 * Career events, newest first: { date, end?, title, detail }. From the record (previous jobs, joining,
 * confirmation) and the movements (promotions, transfers, warnings). Cancelled or rejected movements are left out.
 * `end` is set only for a previous job (its last day), so the screen can show the period.
 */
export function timelineEvents(record, movements, today = new Date()) {
  const r = record ?? {};
  const m = movements ?? {};
  const events = [];
  (r.previous_employments ?? []).forEach((e) => {
    if (!e.from_date && !e.to_date) return;
    events.push({
      date: e.from_date || e.to_date,
      end: e.from_date ? e.to_date : null,
      title: joinWith(" at ", e.role, e.company) || "Previous job",
      detail: "Before joining",
    });
  });
  if (r.date_of_joining) {
    events.push({
      date: r.date_of_joining,
      title: `Joined ${r.company_name || "the company"}`,
      detail: joinWith(" · ", r.branch_name, r.employment_type),
    });
  }
  if (r.confirmation_date) {
    const due = time(r.confirmation_date) > today.getTime();
    events.push({
      date: r.confirmation_date,
      title: due ? "Confirmation due" : "Confirmed in service",
      detail: "",
    });
  }
  (m.promotions ?? []).forEach((p) => {
    if (dropped(p.status)) return;
    const done = String(p.status).toUpperCase() === "EFFECTIVE";
    events.push({
      date: p.effective_from,
      title: `${done ? "Promoted" : "Promotion"} to ${p.to_designation}`,
      detail: joinWith(
        " · ",
        p.from_designation && `From ${p.from_designation}`,
        p.to_grade && `Grade ${p.to_grade}`,
        done ? "" : statusWords(p.status),
      ),
    });
  });
  (m.transfers ?? []).forEach((t) => {
    if (dropped(t.status)) return;
    events.push({
      date: t.effective_from,
      title: transferTitle(t.type),
      detail: joinWith(
        " · ",
        t.new_designation && `As ${t.new_designation}`,
        statusWords(t.status),
      ),
    });
  });
  (m.warnings ?? []).forEach((w) => {
    if (dropped(w.status)) return;
    events.push({
      date: w.issued_on,
      title: `${statusWords(w.type) || "Warning"} issued`,
      detail: joinWith(" · ", w.category, w.severity && `${statusWords(w.severity)} severity`),
    });
  });
  return events.filter((e) => e.date).sort(newestFirst);
}

const num = (v) =>
  v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v);

/**
 * GET /leave/balances/me lines → { name, code, paid, entitled, used, pending, available }. Unpaid leave (LOP) has no
 * balance to show: the backend sends 999 as "unlimited".
 */
export function leaveLines(balances) {
  const list = Array.isArray(balances) ? balances : (balances?.data ?? balances?.items ?? []);
  return (Array.isArray(list) ? list : []).map((b) => ({
    name: b.leave_type_name ?? b.type ?? b.leave_type ?? b.code ?? "Leave",
    code: b.code ?? "",
    paid: b.is_paid !== false,
    entitled: num(b.entitled ?? b.total ?? b.allocated),
    used: num(b.used) ?? 0,
    pending: num(b.pending) ?? 0,
    available: b.is_paid === false ? null : num(b.available ?? b.balance),
  }));
}
