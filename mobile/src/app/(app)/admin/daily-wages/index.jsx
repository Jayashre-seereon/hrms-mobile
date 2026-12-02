import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Actions, Heading, MonthStepper, monthLabel, Wrap } from '@/features/ops/parts';
import { daysIn, markColor, useWageAccess, WAGE_PERIOD } from '@/features/ops/wages';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { StatTile } from '@/ui/dashboard';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useShifts } from '@/web/features/attendance/data/attendance-data';
import {
  summariseWorker,
  useWageAttendance,
  useWageWorkers,
  WAGE_MARKS,
} from '@/web/features/employees/data/wage-workers';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { exportCsv, exportReportPdf } from '@/web/lib/export-utils';

const COLUMNS = [
  'Worker',
  'ID',
  'Wage type',
  'Trade',
  'Contractor',
  'Site / work order',
  'Shift',
  'Present',
  'Half days',
  'Absent',
  'Weekly off',
  'Paid holidays',
  'Hours',
  'OT hours',
  'Payable days',
];

/** One square per day of the month with its mark; tap for the in / out times. */
function DayStrip({ name, days, byDay }) {
  const c = useColors();
  return (
    <Wrap gap={3} style={{ marginVertical: 4 }}>
      {days.map((d) => {
        const a = byDay[d];
        const detail = a
          ? `${a.mark} · ${a.inAt || '—'}–${a.outAt || '—'}${a.otHours ? ` · OT ${a.otHours}h` : ''}`
          : 'Not marked';
        const color = a ? markColor(c, a.mark) : c.border;
        return (
          <Pressable
            key={d}
            onPress={() => Alert.alert(`${name} · ${d}`, detail)}
            accessibilityLabel={`${d}: ${detail}`}
            style={{
              width: 27,
              height: 32,
              borderRadius: 6,
              borderWidth: 1,
              borderStyle: a ? 'solid' : 'dashed',
              borderColor: color,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ fontSize: 8, color: c.muted }}>{d.slice(-2)}</Text>
            <Text style={{ fontSize: 10, fontWeight: '800', color: a ? color : c.muted }}>{a?.mark ?? '·'}</Text>
          </Pressable>
        );
      })}
    </Wrap>
  );
}

/** Daily / monthly wage workers — attendance only (web: Attendance → Daily Wages). */
function DailyWages() {
  const router = useRouter();
  const c = useColors();
  const { canCreate, canEdit, canExport } = useWageAccess();
  const inScope = useScopeMatch();
  const workers = useWageWorkers().filter((w) => inScope(w.orgId, null, w.branch));
  const attendance = useWageAttendance();
  const shifts = useShifts();
  const shiftName = (id) => shifts.find((x) => x.id === id)?.name ?? id;
  const [period, setPeriod] = useState(WAGE_PERIOD);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [siteF, setSiteF] = useState('all');
  const days = useMemo(
    () => Array.from({ length: daysIn(period) }, (_, i) => `${period}-${String(i + 1).padStart(2, '0')}`),
    [period],
  );
  const rows = workers
    .filter(
      (w) =>
        (type === 'all' || w.wageType === type) &&
        (siteF === 'all' || w.site === siteF) &&
        (!q || [w.name, w.id, w.trade, w.contractor, w.site].join(' ').toLowerCase().includes(q.toLowerCase())),
    )
    .map((w) => ({
      w,
      s: summariseWorker(w.id, period, attendance),
      byDay: Object.fromEntries(
        attendance.filter((a) => a.workerId === w.id && a.date.startsWith(period)).map((a) => [a.date, a]),
      ),
    }));
  const totals = rows.reduce(
    (t, { s }) => ({
      present: t.present + s.P,
      half: t.half + s.H,
      absent: t.absent + s.A,
      ot: t.ot + s.otHours,
      payable: t.payable + s.payableDays,
    }),
    { present: 0, half: 0, absent: 0, ot: 0, payable: 0 },
  );
  const sites = [...new Set(workers.map((w) => w.site))];

  const exportRows = rows.map(({ w, s }) => [
    w.name,
    w.id,
    w.wageType,
    w.trade,
    w.contractor,
    w.site,
    shiftName(w.shiftId),
    s.P,
    s.H,
    s.A,
    s.WO,
    s.PH,
    s.hours,
    s.otHours,
    s.payableDays,
  ]);
  const pdf = () =>
    exportReportPdf({
      title: 'Wage-worker attendance register',
      subtitle: `${monthLabel(period)} · ${rows.length} workers · attendance only (wages computed in payroll)`,
      filters: [
        { label: 'Wage type', value: type === 'all' ? 'All' : type },
        { label: 'Site', value: siteF === 'all' ? 'All' : siteF },
      ],
      summary: [
        { label: 'Present days', value: String(totals.present) },
        { label: 'Half days', value: String(totals.half) },
        { label: 'Absent', value: String(totals.absent) },
        { label: 'OT hours', value: String(totals.ot) },
        { label: 'Payable days', value: String(totals.payable) },
      ],
      columns: COLUMNS,
      rows: exportRows,
    });

  return (
    <Page>
      <Header title="Daily Wages" />
      <Wrap gap={10}>
        <StatTile icon="people-outline" label="Workers" value={rows.length} />
        <StatTile icon="checkmark-circle-outline" label="Present days" value={totals.present} />
        <StatTile icon="contrast-outline" label="Half days" value={totals.half} tone="gold" />
        <StatTile icon="close-circle-outline" label="Absent days" value={totals.absent} tone="danger" />
        <StatTile icon="calendar-outline" label="Payable days · OT" value={`${totals.payable} · ${totals.ot} h`} />
      </Wrap>

      <Heading>Daily & monthly wage workers</Heading>
      <Actions
        actions={[
          canCreate && { title: 'Add worker', onPress: () => router.push('/admin/daily-wages/add') },
          canEdit && {
            title: 'Mark attendance',
            variant: 'primary',
            onPress: () => router.push({ pathname: '/admin/daily-wages/mark', params: { period } }),
          },
          canExport && {
            title: 'CSV',
            disabled: !rows.length,
            onPress: () => exportCsv(`wage-attendance-${period}`, COLUMNS, exportRows),
          },
          canExport && { title: 'Register PDF', disabled: !rows.length, onPress: pdf },
        ]}
      />
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Search worker, trade, contractor…" />
      <MonthStepper label="Month" value={period} onChange={setPeriod} />
      <Select
        label="Wage type"
        value={type}
        onChange={setType}
        options={[
          { value: 'all', label: 'All wage types' },
          { value: 'Daily wage', label: 'Daily wage' },
          { value: 'Monthly wage', label: 'Monthly wage' },
        ]}
      />
      <Select
        label="Site"
        value={siteF}
        onChange={setSiteF}
        options={[{ value: 'all', label: 'All sites' }, ...sites.map((s) => ({ value: s, label: s }))]}
      />

      {rows.length === 0 ? <Muted>No wage workers in this scope.</Muted> : null}
      {rows.map(({ w, s, byDay }) => (
        <Card key={w.id} style={{ gap: 6 }}>
          <Pressable
            onPress={() => router.push({ pathname: '/admin/daily-wages/[id]', params: { id: w.id, period } })}
            accessibilityLabel={`${w.name} attendance`}
            style={{ gap: 4 }}>
            <Wrap gap={6} style={{ alignItems: 'center' }}>
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>{w.name}</Text>
              <Badge label={w.wageType} tone="muted" />
              {w.status === 'Inactive' ? <Badge label="Inactive" tone="danger" /> : null}
            </Wrap>
            <Muted style={{ fontSize: 12 }}>
              {w.id} · {w.trade} · {w.contractor}
            </Muted>
            <Muted style={{ fontSize: 12 }}>
              {w.site} · {shiftName(w.shiftId)}
            </Muted>
          </Pressable>
          <DayStrip name={w.name} days={days} byDay={byDay} />
          <View>
            <Row label="P / H / A" value={`${s.P} / ${s.H} / ${s.A}`} />
            <Row label="Hours · OT" value={`${s.hours} h${s.otHours ? ` · +${s.otHours}` : ''}`} />
            <Row label="Payable days" value={s.payableDays} />
          </View>
          <Button
            title="View attendance"
            variant="outline"
            onPress={() => router.push({ pathname: '/admin/daily-wages/[id]', params: { id: w.id, period } })}
          />
        </Card>
      ))}

      <Wrap gap={6}>
        {WAGE_MARKS.map((m) => (
          <View
            key={m.key}
            style={{
              borderWidth: 1,
              borderColor: markColor(c, m.key),
              borderRadius: 999,
              paddingHorizontal: 8,
              paddingVertical: 2,
            }}>
            <Text style={{ color: markColor(c, m.key), fontSize: 11, fontWeight: '700' }}>
              {m.key} · {m.label}
            </Text>
          </View>
        ))}
      </Wrap>
      <Muted style={{ fontSize: 12 }}>
        Payable days = P + ½ × H + paid holidays · wages are computed in Payroll from these days
      </Muted>
    </Page>
  );
}

export default function DailyWagesScreen() {
  const page = useOrgPage('/org/attendance', 'attendance');
  // Web AttendanceView: the Daily Wages tab needs View on its screen.
  const { canView } = useWageAccess();
  return (
    <Gate page={page} title="Daily Wages" allow={canView}>
      <DailyWages />
    </Gate>
  );
}
