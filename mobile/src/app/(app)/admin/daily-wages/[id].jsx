import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { Gate, Notice } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Actions, Heading, monthLabel, Wrap } from '@/features/ops/parts';
import { markTone, useWageAccess, WAGE_PERIOD } from '@/features/ops/wages';
import { Card, Muted } from '@/ui/components';
import { StatTile } from '@/ui/dashboard';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { useShifts } from '@/web/features/attendance/data/attendance-data';
import {
  summariseWorker,
  updateWageWorker,
  useWageAttendance,
  useWageWorkers,
} from '@/web/features/employees/data/wage-workers';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { exportReportPdf } from '@/web/lib/export-utils';

/** One wage worker's month (web: DailyWagesTab → worker detail). */
function Worker({ id, period }) {
  const router = useRouter();
  const inScope = useScopeMatch();
  const w = useWageWorkers().find((x) => x.id === id && inScope(x.orgId, null, x.branch));
  const all = useWageAttendance();
  const shifts = useShifts();
  const { canEdit, canExport } = useWageAccess();
  if (!w) return <Notice title="Wage worker" text="This wage worker is not in the current scope." />;
  const attendance = all
    .filter((a) => a.workerId === w.id && a.date.startsWith(period))
    .sort((a, b) => a.date.localeCompare(b.date));
  const s = summariseWorker(w.id, period, all);

  const pdf = () =>
    exportReportPdf({
      title: `Attendance — ${w.name}`,
      subtitle: `${w.id} · ${w.wageType} · ${w.trade} · ${monthLabel(period)}`,
      summary: [
        { label: 'Present', value: String(s.P) },
        { label: 'Half', value: String(s.H) },
        { label: 'Absent', value: String(s.A) },
        { label: 'OT hours', value: String(s.otHours) },
        { label: 'Payable days', value: String(s.payableDays) },
      ],
      columns: ['Date', 'Mark', 'In', 'Out', 'OT (h)', 'Marked by', 'Note'],
      rows: attendance.map((a) => [a.date, a.mark, a.inAt || '—', a.outAt || '—', a.otHours, a.markedBy, a.note]),
    });
  const toggle = () => {
    updateWageWorker(w.id, { status: w.status === 'Active' ? 'Inactive' : 'Active' });
    Alert.alert('Daily Wages', `${w.name} marked ${w.status === 'Active' ? 'inactive' : 'active'}`);
  };

  return (
    <Page>
      <Header title={w.name} />
      <Card style={{ gap: 6 }}>
        <Wrap gap={6}>
          <Heading>{w.name}</Heading>
          <Badge label={w.wageType} tone="muted" />
          {w.status === 'Inactive' ? <Badge label="Inactive" tone="danger" /> : null}
        </Wrap>
        <Muted>
          {w.id} · {w.trade} · {w.contractor} · {w.site} · {shifts.find((x) => x.id === w.shiftId)?.name ?? w.shiftId} ·
          joined {w.joinedOn}
        </Muted>
      </Card>
      <Wrap gap={10}>
        <StatTile icon="checkmark-circle-outline" label="Present" value={s.P} />
        <StatTile icon="contrast-outline" label="Half" value={s.H} tone="gold" />
        <StatTile icon="close-circle-outline" label="Absent" value={s.A} tone="danger" />
        <StatTile icon="time-outline" label="Hours" value={`${s.hours} h`} tone="info" />
        <StatTile icon="calendar-outline" label="Payable days" value={s.payableDays} />
      </Wrap>
      <Actions
        actions={[
          canEdit && { title: w.status === 'Active' ? 'Mark inactive' : 'Mark active', onPress: toggle },
          canExport && { title: 'Worker attendance PDF', onPress: pdf },
          { title: 'Close', variant: 'primary', onPress: () => router.back() },
        ]}
      />
      <Heading>{monthLabel(period)}</Heading>
      {attendance.length === 0 ? <Muted>No attendance marked in this month.</Muted> : null}
      {attendance.map((a) => (
        <ItemCard
          key={a.date}
          title={a.date}
          badge={<Badge label={a.mark} tone={markTone(a.mark)} />}
          lines={[
            `In ${a.inAt || '—'} · Out ${a.outAt || '—'} · OT ${a.otHours || '—'}`,
            a.markedBy ? `Marked by ${a.markedBy}` : null,
            a.note || null,
          ]}
        />
      ))}
    </Page>
  );
}

export default function WageWorkerScreen() {
  const { id, period } = useLocalSearchParams();
  const page = useOrgPage('/org/attendance', 'attendance');
  const { canView } = useWageAccess();
  const month = /^\d{4}-\d{2}$/.test(String(period)) ? String(period) : WAGE_PERIOD;
  return (
    <Gate page={page} title="Wage worker" allow={canView}>
      <Worker id={String(id)} period={month} />
    </Gate>
  );
}
