/**
 * The parts of the web employee dashboard (MyDashboardView) around the server cards of SelfDashboard. Attendance, leave,
 * hours and pay use the server; salary composition, tasks, goals, appraisal, celebrations and notices run on the web's
 * on-device records, like the web, and say so.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { getMyCalendar, getMyPunches } from '@/api/attendance';
import { getMyRecord } from '@/api/auth';
import { getMyPayslipMonths, money } from '@/api/payslips';
import { ToneBadge } from '@/features/performance/parts';
import { useAccess } from '@/lib/access';
import { profileOf } from '@/store/session';
import { BarList, StackedBarList } from '@/ui/charts';
import { Muted } from '@/ui/components';
import { Progress, StatTile } from '@/ui/dashboard';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { ATTENDANCE_MONTH } from '@/web/features/attendance/data/attendance-data';
import { canOpen, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { announcementsForEmployee, useAnnouncements } from '@/web/features/communications/data/announcement-data';
import {
  useUpcomingAnniversaries,
  useUpcomingBirthdays,
} from '@/web/features/communications/data/notifications-data';
import { usePromotions } from '@/web/features/employees/data/people-cases';
import { useActiveOrgId } from '@/web/features/organization/data/group-data';
import { computePayslipFor, periodLabel, usePayrollRuns } from '@/web/features/payroll/data/payroll-engine';
import { useGoals } from '@/web/features/performance/data/goals-data';
import { appraisalTone, stepForStage, useSelfAppraisals } from '@/web/features/performance/data/self-appraisal';
import {
  dueDateClass,
  isDelayed,
  priorityClass,
  statusToneClass,
  useTasks,
} from '@/web/features/projects/data/task-data';
import { inr } from '@/web/lib/store';
import { SAMPLE_TEXT, Section } from './parts';

const pad = (n) => String(n).padStart(2, '0');
const number = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const round = (v) => Math.round(v * 100) / 100;

/** Server data the extra dashboard cards need. */
export function useDashboardExtras({ me, enabled, hasModule }) {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const last = new Date(year, now.getMonth() - 1, 1);
  const attendance = enabled && hasModule('attendance');
  const employeeId = profileOf(me).employee_id;
  const pay = enabled && Boolean(employeeId) && hasModule('payroll');
  const punches = useQuery({
    queryKey: ['attendance', 'punches', year, month],
    queryFn: () => getMyPunches({ month, year }),
    enabled: attendance,
  });
  const previous = useQuery({
    queryKey: ['attendance', 'punches', last.getFullYear(), last.getMonth() + 1],
    queryFn: () => getMyPunches({ month: last.getMonth() + 1, year: last.getFullYear() }),
    enabled: attendance,
  });
  const calendar = useQuery({
    queryKey: ['attendance', 'calendar', year, month],
    queryFn: () => getMyCalendar(month, year),
    enabled: attendance,
  });
  const payslips = useQuery({
    queryKey: ['payslips', 'months', employeeId],
    queryFn: () => getMyPayslipMonths(employeeId),
    enabled: pay,
  });
  const record = useQuery({ queryKey: ['me', 'record'], queryFn: () => getMyRecord(), enabled });
  const rec = record.data?.record ?? record.data;
  return {
    queries: [
      ...(attendance ? [punches, previous, calendar] : []),
      ...(pay ? [payslips] : []),
      ...(enabled ? [record] : []),
    ],
    punches: [...(previous.data ?? []), ...(punches.data ?? [])],
    calendar: calendar.data,
    payslips: payslips.data ?? [],
    managerName: rec?.reporting_manager?.name ?? null,
    monthTitle: now.toLocaleDateString([], { month: 'long', year: 'numeric' }),
  };
}

/** Entitled / used / on hold per type from the server balances. */
const balanceLines = (balances) =>
  (balances ?? [])
    .map((b) => {
      const entitled = number(b.entitled ?? b.total ?? b.allocated);
      const used = number(b.used);
      const pending = number(b.pending);
      const raw = b.available ?? b.balance;
      const available = raw == null ? Math.max(0, entitled - used - pending) : number(raw);
      const type = b.leave_type_name ?? b.type ?? b.leave_type ?? b.code ?? 'Leave';
      return { type: String(type), entitled, used, pending, available };
    })
    .filter((l) => l.available < 999);

function useMyTasks() {
  const me = useCurrentEmployee();
  const tasks = useTasks().filter((t) => t.assignees.includes(me.id));
  return { tasks, open: tasks.filter((t) => t.status !== 'Completed') };
}

export function DashboardKpis({ summary, balances, payslips }) {
  const router = useRouter();
  const { hasModule } = useAccess();
  const { tasks, open } = useMyTasks();
  const lines = balanceLines(balances);
  const total = lines.reduce((s, l) => s + l.entitled, 0);
  const used = lines.reduce((s, l) => s + l.used + l.pending, 0);
  const lastPaid = [...payslips].sort((a, b) => String(b.month).localeCompare(String(a.month)))[0];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {hasModule('attendance') ? (
        <StatTile
          icon="calendar-outline"
          label="Present days"
          value={summary?.present_days ?? '—'}
          hint={summary ? `${summary.absent_days ?? 0} absent · ${summary.leave_days ?? 0} leave` : undefined}
          onPress={() => router.push('/attendance/history')}
        />
      ) : null}
      {hasModule('leave') ? (
        <StatTile
          icon="airplane-outline"
          label="Leave balance"
          tone="violet"
          value={lines.length ? `${round(total - used)} days` : '—'}
          hint={lines.length ? `${round(used)} of ${round(total)} used` : undefined}
          onPress={() => router.navigate('/leave')}
        />
      ) : null}
      {hasModule('payroll') ? (
        <StatTile
          icon="wallet-outline"
          label="Last net pay"
          tone="gold"
          value={lastPaid?.net_pay != null ? money(lastPaid.net_pay) : '—'}
          hint={lastPaid ? (lastPaid.label ?? lastPaid.month) : 'No processed payroll yet'}
          onPress={() => router.push('/payslips')}
        />
      ) : null}
      <StatTile
        icon="list-outline"
        label="Open tasks"
        tone="info"
        value={String(open.length)}
        hint={`${tasks.length} assigned · ${SAMPLE_TEXT}`}
        onPress={() => router.push('/my-tasks')}
      />
    </View>
  );
}

/** Web AppraisalOutcomeCard: shows only when there is an appraisal or promotion to report. */
export function AppraisalOutcomeCard() {
  const c = useColors();
  const me = useCurrentEmployee();
  const all = useSelfAppraisals().filter((a) => a.empId === me.id);
  const promotions = usePromotions();
  const live = all.find((a) => !['Applied', 'Rejected'].includes(a.stage));
  const done = all
    .filter((a) => a.outcome)
    .sort((x, y) => (x.outcome.appliedOn < y.outcome.appliedOn ? 1 : -1))[0];
  const promos = promotions.filter((p) => p.empId === me.id && p.status !== 'Rejected' && p.status !== 'Draft');
  const promoLive = promos.find((p) => p.status === 'Pending approval' || p.status === 'Approved');
  const promoDone = promos
    .filter((p) => p.status === 'Effective')
    .sort((x, y) => (x.effectiveFrom < y.effectiveFrom ? 1 : -1))[0];
  if (!live && !done && !promoLive && !promoDone) return null;
  const block = { backgroundColor: c.primarySoft, borderRadius: 10, padding: 10, gap: 2 };
  const strong = { color: c.text, fontWeight: '700', fontSize: 13 };
  const body = { color: c.text, fontSize: 12.5 };
  const waiting = stepForStage(live?.stage ?? 'Applied');
  return (
    <Section title="Appraisal & promotion" sample>
      {done ? (
        <View style={block}>
          <Text style={strong}>Latest appraisal outcome · applied {done.outcome.appliedOn}</Text>
          <Text style={body}>
            Grade {done.outcome.previousGrade} → {done.outcome.newGrade} · CTC {inr(done.outcome.previousCtc)} →{' '}
            {inr(done.outcome.newCtc)} (+{done.outcome.hikePct} %) effective {done.outcome.effectiveFrom} ·{' '}
            {done.outcome.letterType} {done.outcome.letterRef}
          </Text>
        </View>
      ) : null}
      {promoDone ? (
        <View style={block}>
          <Text style={strong}>Promotion · effective {promoDone.effectiveFrom}</Text>
          <Text style={body}>
            {promoDone.fromDesignation} → {promoDone.toDesignation} · grade {promoDone.fromGrade} → {promoDone.toGrade} ·
            CTC {inr(promoDone.fromCtc)} → {inr(promoDone.toCtc)} (+{promoDone.hikePct} %) · {promoDone.letterType}{' '}
            {promoDone.letterRef} — download on My Movements & Letters
          </Text>
        </View>
      ) : null}
      {promoLive ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[body, { flex: 1 }]}>
            Promotion to {promoLive.toDesignation} · {promoLive.purpose}
          </Text>
          <ToneBadge
            label={promoLive.status}
            cls={appraisalTone(promoLive.status === 'Approved' ? 'Approved' : 'HR Review')}
          />
        </View>
      ) : null}
      {live ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[body, { flex: 1 }]}>
            {live.purpose} · {live.quarter}
          </Text>
          <ToneBadge label={live.stage} cls={appraisalTone(live.stage)} />
        </View>
      ) : null}
      {waiting ? (
        <Muted style={{ fontSize: 11.5 }}>Waiting on {waiting} approval</Muted>
      ) : done ? (
        <Muted style={{ fontSize: 11.5 }}>Reflected in your salary structure and payslips</Muted>
      ) : null}
    </Section>
  );
}

/** The web employee sidebar: [group, icon, [label, web path, mobile route, module]]. */
const MODULES = [
  ['My Dashboard', 'grid-outline', [['My Dashboard', '/emp/dashboard', '/']]],
  ['My Profile', 'person-circle-outline', [['My Profile', '/emp/profile', '/profile']]],
  [
    'Time & Attendance',
    'time-outline',
    [
      ['Attendance', '/emp/attendance', '/attendance', 'attendance'],
      // Web: /emp/timesheets belongs to no module (module-routes.json), so it needs no module here either.
      ['My Timesheets', '/emp/timesheets', '/timesheets'],
      ['Leave', '/emp/leave', '/leave', 'leave'],
      // Web module-routes.json: /emp/holidays needs the attendance module.
      ['Holiday Calendar', '/emp/holidays', '/holidays', 'attendance'],
      ['Employee Handbook', '/emp/handbook', '/handbook'],
    ],
  ],
  [
    'Payroll & Payslips',
    'wallet-outline',
    [
      ['Salary & Payslips', '/emp/payslips', '/payslips', 'payroll'],
      ['My Reports', '/emp/reports', '/my-reports', 'payroll'],
      ['YTD Reports', '/emp/ytd', '/ytd', 'payroll'],
      ['IT Statement', '/emp/it-statement', '/it-statement', 'payroll'],
      ['IT Declaration', '/emp/it-declaration', '/it-declaration', 'payroll'],
      ['Proof of Investment', '/emp/tax', '/proof-of-investment', 'payroll'],
      ['Claims & Insurance', '/emp/reimbursements', '/my-claims', 'expense'],
      ['Loans & Advances', '/emp/loans', '/my-loans', 'payroll'],
    ],
  ],
  [
    'Performance & Growth',
    'flag-outline',
    [
      ['My Goals', '/emp/goals', '/my-goals', 'performance'],
      ['My Tasks', '/emp/tasks', '/my-tasks'],
      ['Projects & Assignments', '/emp/projects', '/my-projects'],
      ['My Assets', '/emp/assets', '/my-assets', 'assets'],
      ['My Tours', '/emp/tours', '/my-tours', 'tours'],
      ['My Appraisals', '/emp/appraisals', '/my-appraisals', 'performance'],
      ['Team Reviews', '/emp/reviews', '/team-reviews', 'performance'],
      ['My Trainings', '/emp/training', '/my-training', 'learning'],
    ],
  ],
  [
    'Workplace',
    'megaphone-outline',
    [
      ['Notices & Circulars', '/emp/notices', '/notices', 'engagement'],
      ['Helpdesk', '/helpdesk', '/helpdesk', 'helpdesk'],
      ['Raise a Grievance', '/emp/complaints', '/complaints', 'helpdesk'],
      ['Refer a Candidate', '/emp/referrals', '/referrals', 'recruitment'],
    ],
  ],
  [
    'Career & Exit',
    'exit-outline',
    [
      ['My Movements & Letters', '/emp/movements', '/movements'],
      ['Resignation & Exit', '/emp/resignation', '/resignation', 'exit'],
    ],
  ],
];

/** Web ModuleExplorer (portal "emp"): each module expands to the screens this role may open. */
export function ModulesCard() {
  const c = useColors();
  const router = useRouter();
  const role = useCurrentUser().role;
  const { hasModule } = useAccess();
  const [open, setOpen] = useState(null);
  const modules = MODULES.map(([label, icon, items]) => ({
    label,
    icon,
    items: items.filter(([, web, , mod]) => canOpen(role, web) && (!mod || hasModule(...[mod].flat()))),
  })).filter((m) => m.items.length);
  return (
    <Section title="Modules">
      {modules.map((m) => {
        const expanded = open === m.label;
        return (
          <View key={m.label} style={{ borderWidth: 1, borderRadius: 12, borderColor: expanded ? c.primary : c.border }}>
            <Pressable
              onPress={() => setOpen(expanded ? null : m.label)}
              accessibilityState={{ expanded }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 }}>
              <Ionicons name={m.icon} size={20} color={c.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 13.5 }}>{m.label}</Text>
                <Muted style={{ fontSize: 11 }}>
                  {m.items.length} sub-module{m.items.length === 1 ? '' : 's'}
                </Muted>
              </View>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={c.muted} />
            </Pressable>
            {expanded
              ? m.items.map(([label, , href]) => (
                  <Pressable
                    key={href}
                    onPress={() => router.push(href)}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      padding: 12,
                      borderTopWidth: 1,
                      borderColor: c.border,
                    }}>
                    <Text style={{ color: c.text, fontSize: 13.5 }}>{label}</Text>
                    <Ionicons name="arrow-forward" size={14} color={c.muted} />
                  </Pressable>
                ))
              : null}
          </View>
        );
      })}
    </Section>
  );
}

function Meter({ label, percent }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text numberOfLines={1} style={{ color: c.text, fontSize: 13, flexShrink: 1 }}>
          {label}
        </Text>
        <Text style={{ color: c.text, fontSize: 12, fontWeight: '700' }}>{percent}%</Text>
      </View>
      <Progress value={number(percent) / 100} />
    </View>
  );
}

/** Leave balances, this month's attendance, salary composition, daily hours and goal progress. */
export function DashboardCharts({ balances, summary, calendar, punches, monthTitle }) {
  const router = useRouter();
  const { hasModule } = useAccess();
  const me = useCurrentEmployee();
  usePayrollRuns();
  // The month after the web's attendance register: the period the next payroll run covers.
  const [y, m] = ATTENDANCE_MONTH.split('-').map(Number);
  const slipPeriod = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;
  const slip = computePayslipFor(me.id, slipPeriod);
  const goals = useGoals().filter((g) => g.ownerId === me.id || g.owner === me.name);

  const lines = balanceLines(balances);
  const weeklyOffs = Object.values(calendar?.days ?? {}).filter((s) => s === 'WO').length;
  const month = [
    { name: 'Present', value: number(summary?.present_days) },
    { name: 'Paid leave', value: number(summary?.leave_days) },
    { name: 'Absent', value: number(summary?.absent_days) },
    { name: 'Weekly offs', value: weeklyOffs },
  ].filter((d) => d.value);
  const salary = slip
    ? [
        ...slip.earnings.map((e) => ({ name: e.label, value: e.amount })),
        ...slip.deductions.map((d) => ({ name: d.label.replace(/ \(.*\)/, ''), value: d.amount })),
      ]
    : [];
  const hours = [...punches]
    .filter((p) => p.date)
    .sort((a, b) => `${a.date} ${a.in_time ?? ''}`.localeCompare(`${b.date} ${b.in_time ?? ''}`))
    .slice(-10)
    .map((p, i, all) => {
      const day = p.date.slice(5);
      const before = all.slice(0, i).filter((x) => x.date === p.date).length;
      return { name: before ? `${day} (${before + 1})` : day, value: Number(number(p.hours).toFixed(1)) };
    });

  return (
    <>
      {hasModule('leave') ? (
        <Section
          title="My leave balances"
          subtitle="Available · used · on hold, by type"
          action="Open"
          onAction={() => router.navigate('/leave')}>
          <StackedBarList
            data={lines.map((l) => ({
              name: `${l.type.replace(' Leave', '')} · used ${l.used} · on hold ${l.pending}`,
              Available: Math.max(0, l.available),
              Taken: round(l.used + l.pending),
            }))}
            keys={[
              { key: 'Available', label: 'Available' },
              { key: 'Taken', label: 'Used + on hold' },
            ]}
          />
        </Section>
      ) : null}

      {hasModule('attendance') ? (
        <Section
          title={`Attendance · ${monthTitle}`}
          subtitle={`${number(summary?.present_days)} present · ${number(summary?.leave_days)} leave · ${number(summary?.absent_days)} absent`}
          action="Open"
          onAction={() => router.navigate('/attendance')}>
          <BarList data={month} />
        </Section>
      ) : null}

      {hasModule('payroll') ? (
        <Section
          title="Salary composition"
          subtitle={slip ? `Projected net ${inr(slip.net)} · ${periodLabel(slipPeriod)}` : '—'}
          action="Open"
          onAction={() => router.push('/payslips')}
          sample>
          <BarList data={salary} format={inr} empty="No salary structure in the sample records for you." />
        </Section>
      ) : null}

      {hasModule('attendance') ? (
        <Section
          title="Daily hours (last 10 punches)"
          subtitle="From your manual / biometric / geofence punches"
          action="Open"
          onAction={() => router.push('/attendance/punches')}>
          <BarList data={hours} format={(v) => `${v} h`} empty="No punches yet — mark attendance from My Attendance." />
        </Section>
      ) : null}

      {hasModule('performance') ? (
        <Section
          title="Goal progress"
          subtitle={`${goals.length} goals this cycle`}
          action="Open"
          onAction={() => router.push('/my-goals')}
          sample>
          {goals.slice(0, 5).map((g) => (
            <Meter key={g.id} label={g.title} percent={g.progress} />
          ))}
          {goals.length === 0 ? <Muted>No goals set.</Muted> : null}
        </Section>
      ) : null}
    </>
  );
}

export function MyTasksCard() {
  const router = useRouter();
  const c = useColors();
  const { open } = useMyTasks();
  return (
    <Section title="My tasks" action="View all" onAction={() => router.push('/my-tasks')} sample>
      {open.slice(0, 4).map((t) => (
        <View key={t.id} style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 10, gap: 6 }}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 13.5 }}>{t.name}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <ToneBadge label={t.priority} cls={priorityClass(t.priority)} />
            <ToneBadge label={t.status} cls={statusToneClass(t)} />
            <Text style={{ color: dueDateClass(t).includes('destructive') ? c.danger : c.muted, fontSize: 12 }}>
              Due {t.dueDate}
              {isDelayed(t) ? ' · delayed' : ''}
            </Text>
          </View>
          <Meter label="Progress" percent={t.progress} />
        </View>
      ))}
      {open.length === 0 ? <Muted>No open tasks. Nice work.</Muted> : null}
    </Section>
  );
}

/** Web MyTeamCelebrationsCard. */
export function CelebrationsCard() {
  const c = useColors();
  const orgId = useActiveOrgId();
  const birthdays = useUpcomingBirthdays(orgId, 7);
  const anniversaries = useUpcomingAnniversaries(orgId, 7);
  const rows = [
    ...birthdays.map((b) => ({ ...b, label: `Birthday · turning ${b.turningAge}` })),
    ...anniversaries.map((a) => ({ ...a, label: `${a.years}-year anniversary` })),
  ].sort((a, b) => a.daysAway - b.daysAway);
  return (
    <Section title="This Week" sample>
      {rows.length === 0 ? <Muted>Nothing to celebrate this week.</Muted> : null}
      {rows.slice(0, 5).map((r) => (
        <View
          key={`${r.id}-${r.label}`}
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '600', fontSize: 13.5 }}>{r.name}</Text>
            <Muted style={{ fontSize: 12 }}>{r.label}</Muted>
          </View>
          <Badge label={r.daysAway === 0 ? 'Today' : `${r.daysAway}d`} tone="muted" />
        </View>
      ))}
    </Section>
  );
}

export function NoticesCard() {
  const c = useColors();
  const router = useRouter();
  const { hasModule } = useAccess();
  const me = useCurrentEmployee();
  const notices = announcementsForEmployee(useAnnouncements(), me).slice(0, 4);
  return (
    <Section
      title="Notices & circulars"
      action={hasModule('engagement') ? 'View all' : undefined}
      onAction={() => router.push('/notices')}
      sample>
      {notices.map((a) => (
        <View key={a.id} style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 10, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Badge label={a.type} tone="muted" />
            <Muted style={{ fontSize: 12, flex: 1, textAlign: 'right' }}>{a.from}</Muted>
          </View>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 13.5 }}>{a.subject}</Text>
          <Text numberOfLines={2} style={{ color: c.muted, fontSize: 12 }}>
            {a.description}
          </Text>
        </View>
      ))}
    </Section>
  );
}
