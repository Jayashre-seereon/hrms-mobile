import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { getMySummary } from '@/api/attendance';
import { getMyBalances } from '@/api/leave';
import { getMyMovements } from '@/api/movements';
import { employeeIdOf, getMyPayslipMonths, money } from '@/api/payslips';
import { useWebAccess } from '@/features/finance/access';
import { useAccess } from '@/lib/access';
import { errorMessage } from '@/lib/api';
import { useSession } from '@/store/session';
import { Button, ErrorText, Loading, Muted } from '@/ui/components';
import { caseItems, leaveLines, timelineEvents } from '@/web/features/employees/data/record-history';
import { day, Fields, HeadLink, join, Line, range, Section, Stats, Timeline } from './parts';

/**
 * The My record tabs the web shows as "Payroll", "Attendance & Leave", "Cases & Letters" and "Timeline", filled from
 * the endpoints those modules already use. Each screen that owns the data (payslips, attendance, leave, movements)
 * is one tap away.
 */

function Waiting({ query, what }) {
  if (query.isLoading) return <Loading />;
  return (
    <>
      <ErrorText>{errorMessage(query.error, `Could not load ${what}.`)}</ErrorText>
      <Button title="Try again" variant="outline" size="sm" onPress={() => query.refetch()} />
    </>
  );
}

const monthTitle = (period) => {
  const m = /^(\d{4})-(\d{2})/.exec(String(period ?? ''));
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date();
  return d.toLocaleDateString([], { month: 'long', year: 'numeric' });
};
const figure = (v) => (v === null || v === undefined ? null : Number(v).toLocaleString('en-IN'));

/** Salary details from the record, and the last six payslips HR has published (GET /me/payslips/months). */
export function PayrollTab({ record: r }) {
  const router = useRouter();
  const employeeId = employeeIdOf(useSession((s) => s.me));
  const access = useWebAccess('/emp/payslips', 'payroll');
  const months = useQuery({
    queryKey: ['payslips', 'months', employeeId],
    queryFn: () => getMyPayslipMonths(employeeId),
    enabled: access.ok,
  });
  const list = months.data ?? [];
  return (
    <>
      <Section title="Salary">
        <Fields
          empty="No salary details on record yet."
          items={[
            // CTC is only returned when the company lets employees see it.
            ['Annual CTC', r.ctc != null ? money(r.ctc) : null],
            ['Salary grade', r.grade],
            ['Wage type', r.wage_type],
            ['Pay frequency', r.pay_frequency],
            ['Payment mode', r.payment_mode],
            ['Salary account', join(r.bank_name, r.bank_account_number)],
          ]}
        />
      </Section>
      {access.ok ? (
        <Section
          title="Payslips"
          action={list.length ? <HeadLink label="All payslips" onPress={() => router.push('/payslips')} /> : null}>
          {months.data ? null : <Waiting query={months} what="your payslips" />}
          {months.data && !list.length ? <Muted>No payslips have been published yet.</Muted> : null}
          {list.slice(0, 6).map((m, i) => (
            <Line
              key={m.month}
              first={i === 0}
              title={m.label || monthTitle(m.month)}
              sub="Net pay"
              right={m.net_pay != null ? money(m.net_pay) : null}
              onPress={() =>
                router.push({
                  pathname: '/payslips/[id]',
                  params: { id: m.month, label: m.label ?? '', net: String(m.net_pay ?? '') },
                })
              }
            />
          ))}
        </Section>
      ) : null}
    </>
  );
}

/** This month's attendance (GET /attendance/my-summary) and this year's leave balance (GET /leave/balances/me). */
export function AttendanceTab() {
  const router = useRouter();
  const { hasModule } = useAccess();
  const attendanceOn = hasModule('attendance');
  const leaveOn = hasModule('leave');
  // Same query keys as the Home dashboard, so both screens share one answer.
  const summary = useQuery({
    queryKey: ['attendance', 'my-summary'],
    queryFn: () => getMySummary(),
    enabled: attendanceOn,
  });
  const balances = useQuery({ queryKey: ['leave', 'balances', 'me'], queryFn: () => getMyBalances(), enabled: leaveOn });
  if (!attendanceOn && !leaveOn) return <Muted>Attendance and leave are not switched on for your company.</Muted>;
  const s = summary.data;
  const lines = leaveLines(balances.data);
  return (
    <>
      {attendanceOn ? (
        <Section
          title={`Attendance · ${monthTitle(s?.period)}`}
          action={<HeadLink label="History" onPress={() => router.push('/attendance/history')} />}>
          {s ? (
            <>
              <Stats
                items={[
                  ['Present', figure(s.present_days)],
                  ['Absent', figure(s.absent_days)],
                  ['On leave', figure(s.leave_days)],
                  ['Working days', figure(s.working_days)],
                  ['Late marks', figure(s.late_marks)],
                  ['Avg hours / day', figure(s.avg_work_hours)],
                ]}
              />
              <Fields
                empty=""
                items={[
                  ['Half days', s.half_days ? figure(s.half_days) : null],
                  ['Missed punches', s.missed_punches ? figure(s.missed_punches) : null],
                  ['Overtime', s.overtime_hours ? `${figure(s.overtime_hours)} h` : null],
                  ['Short hours', s.short_hours ? `${figure(s.short_hours)} h` : null],
                ]}
              />
            </>
          ) : (
            <Waiting query={summary} what="your attendance" />
          )}
        </Section>
      ) : null}
      {leaveOn ? (
        <Section
          title={`Leave balance · ${new Date().getFullYear()}`}
          action={<HeadLink label="Leave" onPress={() => router.push('/leave')} />}>
          {balances.data ? null : <Waiting query={balances} what="your leave balance" />}
          {balances.data && !lines.length ? <Muted>No leave types are set up for you yet.</Muted> : null}
          {lines.map((b, i) => (
            <Line
              key={`${b.code}-${b.name}`}
              first={i === 0}
              title={b.name}
              sub={b.paid ? join(`Used ${figure(b.used)}`, b.pending ? `Pending ${figure(b.pending)}` : '') : 'Unpaid'}
              right={
                b.paid && b.available != null
                  ? `${figure(b.available)}${b.entitled != null ? ` / ${figure(b.entitled)}` : ''}`
                  : null
              }
            />
          ))}
          {lines.some((b) => b.paid) ? <Muted style={{ fontSize: 12, marginTop: 4 }}>Available / entitled days</Muted> : null}
        </Section>
      ) : null}
    </>
  );
}

/** Promotions, transfers and warnings issued to you (GET /emp/movements). Acting on them happens in My Movements. */
export function CasesTab() {
  const router = useRouter();
  const q = useQuery({ queryKey: ['movements', 'mine'], queryFn: getMyMovements });
  const items = caseItems(q.data);
  return (
    <Section
      title="Cases & letters"
      action={items.length ? <HeadLink label="Open" onPress={() => router.push('/movements')} /> : null}>
      {q.data ? null : <Waiting query={q} what="your letters" />}
      {q.data && !items.length ? <Muted>No promotions, transfers or warnings on record.</Muted> : null}
      {items.map((it, i) => (
        <Line
          key={it.id}
          first={i === 0}
          title={it.title}
          sub={[join(it.kind, `${it.dateLabel} ${day(it.date)}`), it.detail, it.status]}
          onPress={() => router.push('/movements')}
        />
      ))}
    </Section>
  );
}

/** Career events from the record and the movements, newest first. */
export function TimelineTab({ record }) {
  const q = useQuery({ queryKey: ['movements', 'mine'], queryFn: getMyMovements });
  const events = timelineEvents(record, q.data).map((e) => ({
    ...e,
    label: e.end ? range(day(e.date), day(e.end)) : undefined,
    sub: e.detail,
  }));
  return (
    <Section title="Timeline">
      {q.isLoading ? <Loading /> : null}
      {q.error ? <Muted style={{ fontSize: 13 }}>Promotions and transfers could not be loaded.</Muted> : null}
      {!q.isLoading && !events.length ? <Muted>Nothing on your timeline yet.</Muted> : null}
      {q.isLoading ? null : <Timeline events={events} />}
    </Section>
  );
}
