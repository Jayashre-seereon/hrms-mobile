import { api } from '@/lib/api';
import { getAttendanceSummary } from './attendance';
import { num, rowsOf, unwrap } from './common';
import { getGrievanceStats } from './grievances';
import { listPayrollRuns } from './payroll';
/**
 * Company Admin dashboard cards — same calls as the web dashboardApi / dashboardAdapter.
 * Each card loads on its own; a failing call gives `null` for that card only.
 */
export async function headcount() {
  const { data } = await api.get('/employees', { params: { page: 1, limit: 1 } });
  const d = unwrap(data);
  return Array.isArray(d) ? d.length : num(d?.total ?? d?.count ?? rowsOf(d).length);
}
/**
 * Headcount plus the dates the celebrations need (web dashboardApi.employees: pages of 100, at most 10).
 * → { total, people: [{ id, name, dept, dob, doj }] } — active employees only in `people`.
 */
export async function dashboardPeople() {
  const rows = [];
  let total = null;
  for (let page = 1; page <= 10; page += 1) {
    const { data } = await api.get('/employees', { params: { page, limit: 100 } });
    const batch = rowsOf(data);
    rows.push(...batch);
    if (!Array.isArray(data)) total = num(data?.total ?? data?.count) ?? total;
    if (Array.isArray(data) || batch.length < 100 || (total != null && rows.length >= total)) break;
  }
  const day = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v ?? '')) ? String(v).slice(0, 10) : '');
  return {
    total: total ?? rows.length,
    people: rows
      .filter((e) => e.is_active !== false && String(e.status ?? '').toUpperCase() !== 'INACTIVE')
      .map((e) => ({
        id: String(e.id ?? ''),
        name: [e.first_name, e.last_name].filter(Boolean).join(' ') || e.name || e.work_email || '',
        dept: e.department ?? '—',
        dob: day(e.date_of_birth),
        doj: day(e.date_of_joining),
      }))
      .filter((p) => p.id && p.name),
  };
}
export async function attendanceToday(date) {
  const s = await getAttendanceSummary({ view: 'daily', date });
  const total = num(s.total_employees);
  const present = num(s.present);
  return {
    total,
    present,
    absent: num(s.absent),
    onLeave: num(s.leave),
    percent: num(s.attendance_percentage) ?? (total && present != null ? Math.round((present / total) * 100) : null),
  };
}
export async function payrollSummary() {
  const runs = await listPayrollRuns({ limit: 20 });
  const latest = runs[0];
  return {
    latest: latest
      ? {
          id: String(latest.id),
          period: latest.period,
          status: latest.status,
          net: num(latest.net ?? latest.totals?.net),
        }
      : null,
    awaiting: runs.filter((r) => r.status === 'Pending Approval').length,
  };
}
export const grievanceStats = getGrievanceStats;
