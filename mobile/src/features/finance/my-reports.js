import { punchesOf, punchHours, usePunches } from '@/web/features/attendance/data/attendance-self';
import { reimbursementStore } from '@/web/features/finance/data/claims-data';
import { leaveBalances, useLeaveApplications } from '@/web/features/leave/data/leave-engine';
import { outstandingOf, useLoans } from '@/web/features/payroll/data/loans-data';
import { payslipsFor, usePayrollRuns } from '@/web/features/payroll/data/payroll-engine';
import { useGoals } from '@/web/features/performance/data/goals-data';
import { useEvalParams, useReviews, weightedRating } from '@/web/features/performance/data/performance-config';
import { tourRoi, useTours } from '@/web/features/travel/data/tour-data';
import { inr } from '@/web/lib/store';

/**
 * The personal reports of web reports/views/MyReportsView.jsx:
 * [{ key, name, description, columns, rows, summary }]
 */
export function useMyReports(me) {
  usePayrollRuns(); // payslips are read from the payroll store
  const [leave] = useLeaveApplications();
  const punches = usePunches();
  const claims = reimbursementStore.use();
  const loans = useLoans();
  const goals = useGoals();
  const reviews = useReviews();
  const params = useEvalParams();
  const tours = useTours();

  const slips = payslipsFor(me.id);
  const my = punchesOf(punches, me.id);
  const bal = leaveBalances(me.id);
  return [
    {
      key: 'payslips',
      name: 'Salary & payslips',
      description: 'Every processed payslip with gross, deductions and net',
      columns: ['Period', 'Gross', 'PF', 'ESI', 'PT', 'TDS', 'Loan EMI', 'Deductions', 'Net'],
      rows: slips.map(({ run, slip }) => [
        run.period,
        inr(slip.earnedGross),
        inr(slip.pf.employee),
        inr(slip.esi.employee),
        inr(slip.pt),
        inr(slip.tds.monthly),
        inr(slip.loanEmi),
        inr(slip.totalDeductions),
        inr(slip.net),
      ]),
      summary: [
        { label: 'Payslips', value: String(slips.length) },
        { label: 'Net paid (total)', value: inr(slips.reduce((t, x) => t + x.slip.net, 0)) },
      ],
    },
    {
      key: 'attendance',
      name: 'Attendance log',
      description: 'Your punches with hours worked',
      columns: ['Date', 'In', 'Out', 'Hours', 'Source'],
      rows: my.map((p) => [p.date, p.inAt || '—', p.outAt || '—', punchHours(p).toFixed(1), p.source]),
      summary: [
        { label: 'Days punched', value: String(my.length) },
        {
          label: 'Avg hours',
          value: my.length ? (my.reduce((t, p) => t + punchHours(p), 0) / my.length).toFixed(1) : '—',
        },
      ],
    },
    {
      key: 'leave',
      name: 'Leave ledger & balances',
      description: 'Balances by type and every application',
      columns: ['Type', 'Entitled to date', 'Used', 'On hold', 'Available'],
      rows: bal.map((b) => [
        b.type,
        b.entitled,
        b.used,
        b.pending,
        Number.isFinite(b.available) ? b.available : '∞',
      ]),
      summary: [
        { label: 'Applications', value: String(leave.filter((l) => l.empId === me.id).length) },
        { label: 'Pending', value: String(leave.filter((l) => l.empId === me.id && l.status === 'Pending').length) },
      ],
    },
    {
      key: 'leave-apps',
      name: 'Leave applications',
      description: 'Status of each request with approval chain',
      columns: ['Ref', 'Type', 'From', 'To', 'Days', 'Chain', 'Status', 'Decided by'],
      rows: leave
        .filter((l) => l.empId === me.id)
        .map((l) => [
          l.id,
          l.leaveType,
          l.from,
          l.to,
          l.days,
          l.approvalChain ?? 'Manager',
          l.status,
          l.decidedBy ?? '—',
        ]),
      summary: [],
    },
    {
      key: 'claims',
      name: 'Claims & reimbursements',
      description: 'Expense, petty cash and insurance claims',
      columns: ['Ref', 'Claim', 'Type', 'Category', 'Amount', 'Date', 'Stage', 'Status'],
      rows: claims
        .filter((c) => c.empId === me.id)
        .map((c) => [c.id, c.name, c.type, c.category, inr(c.amount), c.date, c.currentStage, c.status]),
      summary: [
        { label: 'Claimed', value: inr(claims.filter((c) => c.empId === me.id).reduce((t, c) => t + c.amount, 0)) },
      ],
    },
    {
      key: 'loans',
      name: 'Loans & advances',
      description: 'Applications, EMI and outstanding',
      columns: ['Ref', 'Type', 'Amount', 'EMI × tenure', 'First EMI', 'Outstanding', 'Status'],
      rows: loans
        .filter((l) => l.empId === me.id)
        .map((l) => [
          l.id,
          l.kind,
          inr(l.amount),
          `${inr(l.emi)} × ${l.tenureMonths}`,
          l.firstEmiPeriod,
          inr(outstandingOf(l)),
          l.status,
        ]),
      summary: [],
    },
    {
      key: 'goals',
      name: 'Goals',
      description: 'Progress, self and manager rating',
      columns: ['Goal', 'Level', 'Due', 'Progress', 'Status', 'Self rating', 'Manager rating'],
      rows: goals
        .filter((g) => g.ownerId === me.id)
        .map((g) => [
          g.title,
          g.level,
          g.due,
          `${g.progress}%`,
          g.status,
          g.selfRating ?? '—',
          g.managerRating ?? '—',
        ]),
      summary: [],
    },
    {
      key: 'reviews',
      name: 'Review history',
      description: 'Quarterly reviews and annual appraisals',
      columns: ['Form', 'Kind', 'Cycle', 'Status', 'Self', 'Manager', 'Final', 'Hike %'],
      rows: reviews
        .filter((r) => r.empId === me.id)
        .map((r) => [
          r.id,
          r.kind,
          r.cycle,
          r.status,
          weightedRating(r.ratings, params, 'self') ?? '—',
          weightedRating(r.ratings, params, 'manager') ?? '—',
          r.hr.calibratedRating ?? '—',
          r.hr.finalHikePct ?? '—',
        ]),
      summary: [],
    },
    {
      key: 'tours',
      name: 'Tours & outcomes',
      description: 'Tours with cost, revenue generated / saved and ROI',
      columns: [
        'Tour',
        'Destination',
        'Dates',
        'Status',
        'Cost',
        'Revenue generated',
        'Revenue saved',
        'ROI %',
      ],
      rows: tours
        .filter((t) => t.employeeId === me.id)
        .map((t) => {
          const r = tourRoi(t);
          return [
            t.id,
            t.destination,
            `${t.startDate} → ${t.endDate}`,
            t.status,
            inr(r.cost),
            inr(t.outcomes?.revenueGenerated ?? 0),
            inr(t.outcomes?.revenueSaved ?? 0),
            t.outcomes ? r.roi : '—',
          ];
        }),
      summary: [],
    },
  ];
}
