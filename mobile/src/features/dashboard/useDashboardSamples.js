/**
 * Everything the web's company dashboard (DashboardView EntityDashboard) computes from its own stores, scoped to the
 * working company / branch the same way (useScopeMatch). Server-backed cards stay in AdminDashboard.
 */
import { useEffect } from 'react';
import { useAssets } from '@/web/features/assets/data/asset-data';
import { ATTENDANCE, ATTENDANCE_MONTH } from '@/web/features/attendance/data/attendance-data';
import { usePunches } from '@/web/features/attendance/data/attendance-self';
import { getCurrentUser, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { announcementsFor, useAnnouncements } from '@/web/features/communications/data/announcement-data';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useExitRequests } from '@/web/features/exit/data/exit-data';
import { reimbursementStore } from '@/web/features/finance/data/claims-data';
import { OPEN_STATUSES, slaState, useTickets } from '@/web/features/helpdesk/data/helpdesk-data';
import { useLeaveApplications } from '@/web/features/leave/data/leave-engine';
import { applyTenantScope, useActiveOrgId } from '@/web/features/organization/data/group-data';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { periodLabel, usePayrollRuns } from '@/web/features/payroll/data/payroll-engine';
import { useFilings } from '@/web/features/payroll/data/statutory-filings';
import { useCandidates } from '@/web/features/recruitment/data/recruitment-store';

const IN_NOTICE = ['Manager Review', 'HR Review', 'Notice Period', 'HR Clearance', 'Final Settlement'];
const EXIT_STAGES = [...IN_NOTICE, 'Exit Completed'];
const HIRING_STAGES = ['Applied', 'Shortlisted', 'Interviewing', 'Finalised', 'Offered', 'Onboarding'];

/** { key: count } → [{ name, value }] */
const countBy = (rows, key) =>
  Object.entries(rows.reduce((m, r) => ((m[r[key]] = (m[r[key]] ?? 0) + 1), m), {})).map(([name, value]) => ({
    name,
    value,
  }));

export function useDashboardSamples() {
  const userId = useCurrentUser().id;
  // As the web's admin shell does: the sample data follows the signed-in person's company.
  useEffect(() => {
    applyTenantScope(getCurrentUser());
  }, [userId]);
  const orgId = useActiveOrgId();
  const directory = useDirectory();
  // Company Admin / Super Admin: the company (or the branch picked in the scope); Branch Admin: their branch.
  const inScope = useScopeMatch();
  const employees = directory.filter((e) => inScope(e.orgId, null, e.branch));
  const punches = usePunches();
  const [leaveApps] = useLeaveApplications();
  const runs = usePayrollRuns()
    .filter((r) => inScope(r.orgId))
    .sort((a, b) => (a.period < b.period ? 1 : -1));
  const announcements = announcementsFor(useAnnouncements(), orgId);
  const latestRun = runs[0];
  // Every people-linked store is filtered to the employees in scope.
  const ids = new Set(employees.map((e) => e.id));
  const exits = useExitRequests().filter((x) => ids.has(x.empId));
  const claims = reimbursementStore.use().filter((c) => ids.has(c.empId));
  const tickets = useTickets().filter((t) => inScope(t.orgId, t.requesterId));
  const candidates = useCandidates();
  const assets = useAssets();
  const filings = useFilings().filter((f) => inScope(f.orgId));
  const leave = leaveApps.filter((l) => ids.has(l.empId));

  const byDept = countBy(employees, 'dept').sort((a, b) => b.value - a.value);
  const byBranch = countBy(employees, 'branch');
  const byStatus = ['Active', 'On Leave', 'Notice']
    .map((st) => ({ name: st, value: employees.filter((e) => e.status === st).length }))
    .filter((d) => d.value);

  // Last 12 working days of the register month: register + self-service punches.
  const attendanceTrend = (() => {
    const [y, m] = ATTENDANCE_MONTH.split('-').map(Number);
    const out = [];
    for (let d = 1; d <= 31; d++) {
      const dt = new Date(y, m - 1, d);
      if (dt.getMonth() !== m - 1 || dt.getDay() === 0 || dt.getDay() === 6) continue;
      const iso = `${ATTENDANCE_MONTH}-${String(d).padStart(2, '0')}`;
      let P = 0;
      let L = 0;
      let A = 0;
      ATTENDANCE.filter((r) => ids.has(r.empId)).forEach((r) => {
        const st = punches.some((p) => p.empId === r.empId && p.date === iso) ? 'P' : r.days[iso];
        if (st === 'P') P++;
        else if (st === 'L') L++;
        else A++;
      });
      out.push({ day: d, Present: P, Leave: L, Absent: A });
    }
    return out.slice(-12);
  })();

  const payrollTrend = [...runs]
    .filter((r) => r.status === 'Processed' || r.status === 'Paid')
    .sort((a, b) => (a.period < b.period ? -1 : 1))
    .map((r) => ({
      period: r.period,
      Gross: r.totals.earnedGross,
      Net: r.totals.net,
      'Employer cost': r.totals.employerCost,
    }));

  const t = latestRun?.totals;
  const statutoryMix = t
    ? [
        { name: 'PF (EE+ER)', value: t.pfEmployee + t.vpf + t.pfEmployer + t.pfAdmin + t.edli },
        { name: 'ESI', value: t.esiEmployee + t.esiEmployer },
        { name: 'Professional tax', value: t.pt },
        { name: 'TDS', value: t.tds },
        { name: 'NPS', value: t.npsEmployee + t.npsEmployer },
        { name: 'LWF', value: t.lwfEmployee + t.lwfEmployer },
      ].filter((d) => d.value > 0)
    : [];

  const leaveByType = Array.from(new Set(leave.map((l) => l.leaveType))).map((type) => {
    const rows = leave.filter((l) => l.leaveType === type);
    const days = (status) => rows.filter((l) => l.status === status).reduce((s, l) => s + l.days, 0);
    return {
      name: type.replace(' Leave', '').replace(' (LOP)', ''),
      Approved: days('Approved'),
      Pending: days('Pending'),
      Rejected: days('Rejected'),
    };
  });

  const hiringFunnel = HIRING_STAGES.map((st) => ({
    name: st,
    value: candidates.filter((c) => c.stage === st).length,
  }));
  const exitPipeline = EXIT_STAGES.map((st) => ({ name: st, value: exits.filter((x) => x.stage === st).length }));
  const assetMix = countBy(
    assets.filter((a) => inScope(a.orgId)),
    'status',
  );
  const open = tickets.filter((x) => OPEN_STATUSES.includes(x.status));
  const ticketMix = [
    { name: 'Unattended', match: (x) => x.status === 'New' || !x.assigneeId },
    { name: 'In progress', match: (x) => OPEN_STATUSES.includes(x.status) && x.status !== 'New' && !!x.assigneeId },
    { name: 'Resolved / closed', match: (x) => x.status === 'Resolved' || x.status === 'Closed' },
  ].map(({ name, match }) => ({ name, value: tickets.filter(match).length }));

  const complianceRows = [...filings].sort((a, b) => (a.period < b.period ? 1 : -1)).slice(0, 6);

  const pendingLeave = leave.filter((l) => l.status === 'Pending').length;
  const pendingClaims = claims.filter((c) => c.status === 'Submitted');
  const bigClaim = pendingClaims.some((c) => c.amount > 25000);
  const payrollAwaiting = runs.filter((r) => r.status === 'Pending Approval').length;
  const pendingExits = exits.filter((x) => x.stage === 'Manager Review' || x.stage === 'HR Review').length;
  const unattended = open.filter((x) => slaState(x).resolve === 'Breached').length;
  const s = (n) => (n === 1 ? '' : 's');
  // `to` is the web screen; the dashboard drops rows whose screen the role cannot open.
  const pendingApprovals = [
    {
      title: `${pendingLeave} leave request${s(pendingLeave)}`,
      detail: 'Awaiting manager / HR decision',
      tone: pendingLeave ? 'gold' : 'primary',
      to: '/org/leave',
    },
    {
      title: `${pendingClaims.length} expense claim${s(pendingClaims.length)}`,
      detail: bigClaim ? 'Includes claims above ₹25,000' : 'Within approval limits',
      tone: bigClaim ? 'danger' : 'primary',
      to: '/org/claims',
    },
    {
      title: `${payrollAwaiting} payroll run${s(payrollAwaiting)}`,
      detail: 'Pending finance approval',
      tone: payrollAwaiting ? 'danger' : 'primary',
      to: '/org/finance',
    },
    {
      title: `${pendingExits} resignation review${s(pendingExits)}`,
      detail: 'Manager review / HR clearance',
      tone: pendingExits ? 'gold' : 'primary',
      to: '/org/exits',
    },
    {
      title: `${unattended} SLA-breached ticket${s(unattended)}`,
      detail: `${open.length} open on the helpdesk`,
      tone: unattended ? 'gold' : 'primary',
      to: '/helpdesk',
    },
  ];

  return {
    employees,
    announcementCount: announcements.length,
    inNotice: exits.filter((x) => IN_NOTICE.includes(x.stage)).length,
    exitCount: exits.length,
    candidateCount: candidates.length,
    latestPeriod: latestRun ? periodLabel(latestRun.period) : null,
    byDept,
    byBranch,
    byStatus,
    attendanceTrend,
    payrollTrend,
    statutoryMix,
    leaveByType,
    hiringFunnel,
    exitPipeline,
    assetMix,
    ticketMix,
    complianceRows,
    pendingApprovals,
  };
}
