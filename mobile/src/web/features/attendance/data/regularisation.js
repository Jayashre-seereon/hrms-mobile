/* eslint-disable */
// Copied from hrms-frontenddev/src/features/attendance/data/regularisation.js by scripts/sync-web-logic.js. Do not edit here.
import '@/web/setup';
/**
 * Regularisation requests: the clock picker's arithmetic, the hours asked for, and the approval steps of a request.
 * Shared with the mobile app (npm run sync:web copies this file). Plain functions only: no browser, no React.
 * Times are "HH:MM" in 24-hour form, as the server takes them.
 */

const pad = (n) => String(n).padStart(2, "0");

/** "15:51:08" → "15:51"; "" for no value. */
export const toHHMM = (t) => (t ? String(t).slice(0, 5) : "");

/** "14:05" → { hour: 2, minute: 5, period: "PM" }, or null. */
export function splitTime(value) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(value ?? ""));
  if (!m) return null;
  const h = Number(m[1]);
  return { hour: h % 12 || 12, minute: Number(m[2]), period: h >= 12 ? "PM" : "AM" };
}

/** { hour: 2, minute: 5, period: "PM" } → "14:05". */
export const joinTime = ({ hour, minute, period }) =>
  `${pad((hour % 12) + (period === "PM" ? 12 : 0))}:${pad(minute)}`;

/** "14:05" → "2:05 PM"; "" for no value. */
export function clockLabel(value) {
  const t = splitTime(value);
  return t ? `${t.hour}:${pad(t.minute)} ${t.period}` : "";
}

/** The numbers printed on the clock face, from the top, clockwise. */
export const CLOCK_FACE = {
  hour: [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  minute: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55],
};

/** The hour (1–12) or minute (0–59) at dx, dy from the middle of the clock (y grows downwards). */
export function clockValueAt(dx, dy, mode) {
  const degrees = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
  return mode === "hour" ? Math.round(degrees / 30) % 12 || 12 : Math.round(degrees / 6) % 60;
}

/** The angle of the clock hand, clockwise from the top. */
export const clockAngle = (value, mode) => (mode === "hour" ? (value % 12) * 30 : value * 6);

const minutesOf = (value) => {
  const [h, m] = String(value).split(":").map(Number);
  return h * 60 + m;
};

/** Whether the out time can only be on the next day (it is not after the in time). */
export const endsNextDay = (inTime, outTime) =>
  Boolean(inTime && outTime) && minutesOf(outTime) <= minutesOf(inTime);

/**
 * Minutes from the in time to the out time; null when a time is missing or the two do not make a working day.
 * An out time later on the clock *and* on the next day only fits a night-shift punch made after midnight, whose date
 * is the day the shift began: both times are then on that next day (`existing`: the in time is the punch's own).
 */
export function workedMinutes(inTime, outTime, nextDay, existing = false) {
  if (!inTime || !outTime) return null;
  const diff = minutesOf(outTime) - minutesOf(inTime);
  if (!nextDay) return diff > 0 ? diff : null;
  if (diff <= 0) return diff + 1440;
  return existing ? diff : null;
}

/** 510 → "8h 30m". */
export const durationLabel = (minutes) =>
  minutes == null ? "" : `${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m`;

/** "2026-12-21" → "Mon, 21 Dec 2026". */
export function dayLabel(date) {
  const [y, m, d] = String(date ?? "").slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  const at = new Date(y, m - 1, d);
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][at.getDay()];
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
  return `${weekday}, ${d} ${month} ${y}`;
}

/**
 * The approval steps of a request, in order: [{ key, order, label, state, by, at, remarks }], state being
 * approved | rejected | current | waiting | skipped (the request ended before the step).
 * Two steps under the company's saved flow (FLOW) or "manager then HR" (BOTH), otherwise one.
 */
export function approvalSteps(r) {
  const flow = r.approval_chain === "FLOW";
  const manager = { key: "MANAGER", label: flow ? "First approval" : "Manager", decision: r.manager_decision };
  const hr = { key: "HR", label: flow ? "Final approval" : "HR", decision: r.hr_decision };
  const pending = r.status === "PENDING";
  let steps;
  if (flow) steps = [manager, hr];
  else if (r.approval_chain === "BOTH")
    // with no manager who can sign in the request goes straight to HR
    steps = r.manager_decision || r.stage === "MANAGER" || (!pending && !r.hr_decision) ? [manager, hr] : [hr];
  else steps = [r.hr_decision || r.stage === "HR" || (r.approval_chain === "HR_ONLY" && !r.manager_decision) ? hr : manager];
  return steps.map(({ key, label, decision }, i) => ({
    key,
    label,
    order: i + 1,
    state: decision
      ? decision.status === "REJECTED"
        ? "rejected"
        : "approved"
      : !pending
        ? "skipped"
        : r.stage === key
          ? "current"
          : "waiting",
    by: decision?.by ?? (pending && r.stage === key && r.pending_with?.length ? r.pending_with.join(", ") : null),
    at: decision?.at ?? null,
    remarks: decision?.reason ?? null,
  }));
}
