/* eslint-disable */
// Copied from hrms-frontenddev/src/features/payroll/data/my-payslip.js by scripts/sync-web-logic.js. Do not edit here.
import '@/web/setup';
/**
 * Employee portal → My Payslips: one published payslip (GET /me/payslips?month=YYYY-MM) as the screens show it.
 * HR publishes it in the payroll run; the employee sees it once the run is marked Paid. Pure data and functions with
 * no imports, so the mobile app copies this file as it is (hrms-mobile scripts/sync-web-logic.js). Amounts stay
 * numbers: each screen formats them in rupees.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const has = (v) => v !== null && v !== undefined && String(v).trim() !== "";
const amountOf = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
/** Days and hours without trailing zeros: 26, 1.5. */
const count = (v) => (Number.isFinite(Number(v)) ? String(Number(v)) : String(v));

/** A PAN or UAN as a payslip shows it: only the last four characters, like the account number. */
export function maskId(value) {
  const text = String(value ?? "").trim();
  return text.length <= 4 ? text : "X".repeat(text.length - 4) + text.slice(-4);
}

/** "2026-12-05" → "5 Dec 2026"; "" when there is no date. */
export function payDay(iso) {
  if (!has(iso)) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : String(iso);
}

/**
 * The payslip as the screens show it: the totals, then [label, value] rows per block, empty rows left out.
 * Overtime is paid outside the earnings list (gross = earnings + overtime), so it is added as its own earning row and
 * the earnings add up to the gross.
 */
export function payslipView(slip) {
  const s = slip ?? {};
  const att = s.attendance ?? {};
  const earnings = (s.earnings ?? []).map((x) => [x.label ?? x.name ?? "Earning", amountOf(x.amount)]);
  if (amountOf(s.overtime_amount) > 0) earnings.push(["Overtime", amountOf(s.overtime_amount)]);
  const deductions = (s.deductions ?? []).map((x) => [x.label ?? x.name ?? "Deduction", amountOf(x.amount)]);
  const attendance = [
    ["Working days", att.working_days],
    ["Paid days", att.paid_days],
    ["Present", att.present],
    ["Paid leave", att.paid_leave],
    ["Loss of pay days", att.lop_days],
    ["Weekly offs", att.weekly_offs],
    ["Holidays", att.holidays],
    ["Overtime hours", amountOf(att.ot_hours) > 0 ? att.ot_hours : null],
  ]
    .filter(([, v]) => has(v))
    .map(([label, v]) => [label, count(v)]);
  const bank = [
    ["Bank", s.bank?.bank_name],
    ["Account", s.bank?.account_no],
    ["IFSC", s.bank?.ifsc],
  ].filter(([, v]) => has(v));
  const e = s.employee ?? {};
  const employee = [
    ["Employee ID", e.code],
    ["Designation", e.designation],
    ["Department", e.department],
    ["PAN", e.pan],
    ["UAN", e.uan],
  ].filter(([, v]) => has(v));
  return {
    month: s.month ?? "",
    title: s.label ?? s.month ?? "Payslip",
    paidOn: payDay(s.pay_date),
    net: amountOf(s.net_pay),
    gross: amountOf(s.gross),
    totalDeductions: amountOf(s.total_deductions),
    earnings,
    deductions,
    attendance,
    bank,
    employee,
  };
}
