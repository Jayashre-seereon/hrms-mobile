/**
 * The parts of the web employee dashboard (MyDashboardView) around the server cards of SelfDashboard. Everything here
 * comes from the server: attendance, leave, hours, the latest published payslip, promotions and the published notices.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { getMyCalendar, getMyPunches } from '@/api/attendance';
import { getMyRecord } from '@/api/auth';
import { getMyMovements } from '@/api/movements';
import { getPoliciesCirculars } from '@/api/notices';
import { getMyPayslip, getMyPayslipMonths, money } from '@/api/payslips';
import { useAccess } from '@/lib/access';
import { profileOf } from '@/store/session';
import { BarList, StackedBarList } from '@/ui/charts';
import { Muted } from '@/ui/components';
import { StatTile } from '@/ui/dashboard';
import { fmtDate } from '@/ui/format';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { canOpen, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { Section } from './parts';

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
  // The newest published month, for the salary composition chart.
  const latestMonth = (payslips.data ?? []).map((p) => String(p.month ?? '')).filter(Boolean).sort().pop();
  const slip = useQuery({
    queryKey: ['payslips', 'one', latestMonth, employeeId],
    queryFn: () => getMyPayslip(latestMonth, employeeId),
    enabled: pay && Boolean(latestMonth),
  });
  const record = useQuery({ queryKey: ['me', 'record'], queryFn: () => getMyRecord(), enabled });
  const rec = record.data?.record ?? record.data;
  return {
    queries: [
      ...(attendance ? [punches, previous, calendar] : []),
      ...(pay ? [payslips] : []),
      ...(pay && latestMonth ? [slip] : []),
      ...(enabled ? [record] : []),
    ],
    punches: [...(previous.data ?? []), ...(punches.data ?? [])],
    calendar: calendar.data,
    payslips: payslips.data ?? [],
    slip: slip.data ?? null,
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

export function DashboardKpis({ summary, balances, payslips }) {
  const router = useRouter();
  const { hasModule } = useAccess();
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
    </View>
  );
}

const up = (v) => String(v ?? '').toUpperCase();

/** Web AppraisalOutcomeCard, from the server's promotions (GET /emp/movements). Shows only when there is one. */
export function AppraisalOutcomeCard() {
  const c = useColors();
  const router = useRouter();
  const query = useQuery({ queryKey: ['movements', 'mine'], queryFn: getMyMovements });
  const promos = (query.data?.promotions ?? []).filter((p) => !['CANCELLED', 'REJECTED', 'DRAFT'].includes(up(p.status)));
  const done = promos
    .filter((p) => up(p.status) === 'EFFECTIVE')
    .sort((x, y) => String(y.effective_from ?? '').localeCompare(String(x.effective_from ?? '')))[0];
  const live = promos.find((p) => up(p.status) !== 'EFFECTIVE');
  if (!done && !live) return null;
  const block = { backgroundColor: c.mutedBg, borderRadius: 10, padding: 10, gap: 2 };
  const strong = { color: c.text, fontWeight: '700', fontSize: 13 };
  const body = { color: c.text, fontSize: 12.5 };
  const grade = (p) => (p.from_grade || p.to_grade ? ` · grade ${p.from_grade ?? '—'} → ${p.to_grade ?? '—'}` : '');
  return (
    <Section title="Promotion" action="Open" onAction={() => router.push('/movements')}>
      {done ? (
        <View style={block}>
          <Text style={strong}>Promotion · effective {fmtDate(done.effective_from)}</Text>
          <Text style={body}>
            {done.from_designation ?? '—'} → {done.to_designation ?? '—'}
            {grade(done)}
            {done.letter_ref ? ` · ${done.letter_type ?? 'Letter'} ${done.letter_ref}` : ''}
          </Text>
        </View>
      ) : null}
      {live ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={[body, { flex: 1 }]}>
            Promotion to {live.to_designation ?? '—'}
            {live.purpose ? ` · ${live.purpose}` : ''}
          </Text>
          <Badge label={live.status} />
        </View>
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

/** Leave balances, this month's attendance, salary composition (latest payslip) and daily hours. */
export function DashboardCharts({ balances, summary, calendar, punches, monthTitle, slip }) {
  const router = useRouter();
  const { hasModule } = useAccess();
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
        ...(slip.earnings ?? []).map((e) => ({ name: e.label, value: number(e.amount) })),
        ...(slip.deductions ?? []).map((d) => ({ name: String(d.label).replace(/ \(.*\)/, ''), value: number(d.amount) })),
      ].filter((d) => d.value)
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
          subtitle={slip ? `Net ${money(slip.net_pay)} · ${slip.label ?? slip.month}` : 'From your latest published payslip'}
          action="Open"
          onAction={() => router.push('/payslips')}>
          <BarList data={salary} format={money} empty="No published payslip yet." />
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

    </>
  );
}

/** The newest policies and circulars HR published (GET /documents/policies-circulars). Hidden when there are none. */
export function NoticesCard() {
  const c = useColors();
  const router = useRouter();
  const { hasModule } = useAccess();
  const query = useQuery({ queryKey: ['policies-circulars'], queryFn: () => getPoliciesCirculars() });
  const notices = (query.data ?? []).slice(0, 4);
  if (!notices.length) return null;
  return (
    <Section
      title="Notices & circulars"
      action={hasModule('engagement') ? 'View all' : undefined}
      onAction={() => router.push('/notices')}>
      {notices.map((d) => (
        <View key={d.id} style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 10, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Badge label={d.category} tone="muted" />
            <Muted style={{ fontSize: 12, flex: 1, textAlign: 'right' }}>
              {d.effective_date ? fmtDate(d.effective_date) : ''}
            </Muted>
          </View>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 13.5 }}>{d.document_name}</Text>
          {d.description ? (
            <Text numberOfLines={2} style={{ color: c.muted, fontSize: 12 }}>
              {d.description}
            </Text>
          ) : null}
        </View>
      ))}
    </Section>
  );
}
