import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { getAttendanceReport, getWorkHours, periodOf, recentPeriods } from '@/api/admin/attendance';
import { listBranches } from '@/api/admin/masters-extra';
import { errorDetail, errorMessage } from '@/lib/api';
import { useAccess, useScope } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { ExportBar } from '@/ui/ExportBar';
import { Badge, Header, ItemCard, Page, Segments, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const num = (v) => (v === null || v === undefined ? '—' : v);
const hhmm = (t) => (t ? String(t).slice(0, 5) : '—');
const pctTone = (v) => (v == null ? 'muted' : v >= 95 ? 'success' : v >= 80 ? 'warning' : 'danger');
const BANDS = [
  { value: '', label: 'All attendance' },
  { value: 'high', label: 'High (95%+)' },
  { value: 'medium', label: 'Medium (80-95%)' },
  { value: 'low', label: 'Low (<80%)' },
];
const SORTS = [
  { value: '', label: 'Default' },
  { value: 'name', label: 'Name' },
  { value: '-attendance_pct', label: 'Attendance % (high first)' },
  { value: 'attendance_pct', label: 'Attendance % (low first)' },
  { value: '-absent', label: 'Most absent' },
  { value: '-late_marks', label: 'Most late marks' },
  { value: '-overtime_hours', label: 'Most overtime' },
];
/** Each segment is one screen of the role permission screen (web AttendanceView tabs); View shows it, Export its CSV. */
const TABS = [
  { value: 'report', label: 'Attendance report', screen: 'attendance.daily.attendance-report', name: 'Attendance Report' },
  { value: 'hours', label: 'Work hours & OT', screen: 'attendance.daily.work-hours-overtime', name: 'Work Hours & Overtime' },
];
/** The web's CSV columns (AttendanceReportApiTab / WorkHoursApiTab). */
const reportCsv = (data, month) => ({
  name: `attendance-report-${data?.month ?? month}`,
  title: 'Attendance Report',
  columns: ['Employee', 'Code', 'Dept', 'Office', 'Shift', 'Working', 'Present', 'Absent', 'Leave', 'WO', 'Holidays', 'Half', 'Late', 'OT h', 'Short h', 'Attendance %'],
  rows: (data?.employees ?? []).map((r) => [r.name, r.employee_code, r.department, r.office, r.shift, r.working_days, r.present, r.absent, r.leave, r.weekly_offs, r.holidays, r.half_days, r.late_marks, r.overtime_hours, r.short_hours, r.attendance_pct]),
});
const hoursCsv = (data, month) => ({
  name: `work-hours-${data?.month ?? month}`,
  title: 'Work Hours & Overtime',
  columns: ['Employee', 'Code', 'Shift', 'Days worked', 'Worked h', 'Overtime h', 'Short h', 'Late days', 'Half days'],
  rows: (data?.employees ?? []).map((r) => [r.name, r.employee_code, r.shift, r.totals?.days_worked, r.totals?.worked_hours, r.totals?.overtime_hours, r.totals?.short_hours, r.totals?.late_days, r.totals?.half_days]),
});
const EMPTY = { month: periodOf(), office: '', dept: '', shift: '', empId: '', band: '', sort: '' };

/** Value that settles `ms` after the last change (web: 250 ms debounced report calls). */
function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Shown instead of the list on 403 (web: Blocked). `name` = the screen the user was granted. */
function blockedText(error, name) {
  const status = error?.response?.status;
  const msg = errorMessage(error, 'Could not load the report.');
  const detail = errorDetail(error);
  if (status === 403 && /module not enabled/i.test(`${detail} ${msg}`)) return 'Attendance is not enabled for this company.';
  if (status === 403)
    return `The server refused ${name} (403${detail ? `: ${detail}` : ''}). The screen is granted to your role, but the attendance API did not allow this request — the backend permission check for this endpoint needs to accept the role's screen grant.`;
  return msg;
}

/**
 * Attendance Report + Work Hours & Overtime (web: AttendanceReportApiTabs).
 * GET /attendance/report?month&dept&office&shift&empId&band&sort and GET /attendance/work-hours?month&dept&office&shift&empId.
 */
export default function AttendanceReportsScreen() {
  const c = useColors();
  const { companyId } = useScope();
  const { canScreen } = useAccess();
  const tabs = TABS.filter((t) => canScreen(t.screen, 'View'));
  const params = useLocalSearchParams();
  const [picked, setTab] = useState(params.tab === 'hours' ? 'hours' : 'report');
  const tab = tabs.some((t) => t.value === picked) ? picked : (tabs[0]?.value ?? null);
  const current = TABS.find((t) => t.value === tab);
  const canExport = current ? canScreen(current.screen, 'Export') : false;
  const [f, setF] = useState(EMPTY);
  const [open, setOpen] = useState(null);
  const set = (patch) => setF((prev) => ({ ...prev, ...patch }));

  const branches = useQuery({
    queryKey: ['admin', 'attendance', 'branches', companyId ?? ''],
    queryFn: () => listBranches(companyId || null),
    enabled: tabs.length > 0,
  });
  const d = useDebounced(f);
  const base = { month: d.month, dept: d.dept.trim(), office: d.office, shift: d.shift.trim(), empId: d.empId.trim() };
  const report = useQuery({
    queryKey: ['admin', 'attendance', 'report', base, d.band, d.sort],
    queryFn: () => getAttendanceReport({ ...base, band: d.band, sort: d.sort }),
    enabled: tab === 'report',
  });
  const hours = useQuery({
    queryKey: ['admin', 'attendance', 'work-hours', base],
    queryFn: () => getWorkHours(base),
    enabled: tab === 'hours',
  });
  const q = tab === 'report' ? report : hours;
  const rows = q.data?.employees ?? [];
  const officeOptions = [
    { value: '', label: 'All offices' },
    ...(branches.data ?? []).filter((b) => b.name).map((b) => ({ value: b.name, label: b.name })),
  ];

  if (!tabs.length)
    return (
      <Page>
        <Header title="Attendance reports" />
        <Card>
          <Muted>You do not have access to any Attendance report. Ask your administrator for permission.</Muted>
        </Card>
      </Page>
    );

  return (
    <Page onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <Header title="Attendance reports" />
      <CompanyScopeNotice />
      {tabs.length > 1 ? <Segments value={tab} options={tabs} onChange={setTab} /> : null}

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Select label="Month" value={f.month} options={recentPeriods()} onChange={(month) => set({ month })} />
        </View>
        <View style={{ flex: 1 }}>
          <Select label="Office" value={f.office} options={officeOptions} onChange={(office) => set({ office })} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="Department" value={f.dept} onChangeText={(dept) => set({ dept })} placeholder="Department" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Shift" value={f.shift} onChangeText={(shift) => set({ shift })} placeholder="Shift" />
        </View>
      </View>
      <Field
        label="Employee"
        value={f.empId}
        onChangeText={(empId) => set({ empId })}
        placeholder="Employee id / code"
        autoCapitalize="none"
      />
      {tab === 'report' ? (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Select label="Attendance" value={f.band} options={BANDS} onChange={(band) => set({ band })} />
          </View>
          <View style={{ flex: 1 }}>
            <Select label="Sort" value={f.sort} options={SORTS} onChange={(sort) => set({ sort })} />
          </View>
        </View>
      ) : null}

      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <Card>
          <ErrorText>{blockedText(q.error, current?.name)}</ErrorText>
        </Card>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Muted style={{ flexShrink: 1 }}>
              {q.data?.total_employees ?? rows.length} employees · {q.data?.month ?? f.month}
            </Muted>
            {canExport ? (
              <ExportBar
                compact
                formats={['csv']}
                disabled={!rows.length}
                getData={() => (tab === 'report' ? reportCsv(q.data, f.month) : hoursCsv(q.data, f.month))}
              />
            ) : null}
          </View>
          {rows.length === 0 ? <Muted>No employees in this scope.</Muted> : null}
          {tab === 'report'
            ? rows.map((r) => (
                <ItemCard
                  key={String(r.employee_id)}
                  title={r.name || r.employee_code || 'Employee'}
                  badge={
                    <Badge
                      label={r.attendance_pct == null ? '—' : `${r.attendance_pct} %`}
                      tone={pctTone(r.attendance_pct)}
                    />
                  }
                  lines={[
                    [r.employee_code, r.department, r.office, r.shift].filter(Boolean).join(' · ') || null,
                    `Working ${num(r.working_days)} · Present ${num(r.present)} · Absent ${num(r.absent)} · Leave ${num(r.leave)}`,
                    `WO ${num(r.weekly_offs)} · Holidays ${num(r.holidays)} · Half ${num(r.half_days)} · Late ${num(r.late_marks)}`,
                    `OT ${num(r.overtime_hours)} h · Short ${num(r.short_hours)} h`,
                  ]}
                />
              ))
            : rows.map((r) => {
                const t = r.totals ?? {};
                const expanded = open === r.employee_id;
                return (
                  <ItemCard
                    key={String(r.employee_id)}
                    title={r.name || r.employee_code || 'Employee'}
                    onPress={() => setOpen(expanded ? null : r.employee_id)}
                    lines={[
                      [r.employee_code, r.shift].filter(Boolean).join(' · ') || null,
                      `Days worked ${num(t.days_worked)} · Worked ${num(t.worked_hours)} h`,
                      `OT ${num(t.overtime_hours)} h · Short ${num(t.short_hours)} h · Late ${num(t.late_days)} · Half ${num(t.half_days)}`,
                      expanded ? null : 'Tap for day-wise hours',
                    ]}>
                    {expanded ? (
                      <View style={{ marginTop: 6, gap: 6 }}>
                        {(r.days ?? []).length === 0 ? <Muted>No punches this month.</Muted> : null}
                        {(r.days ?? []).map((d) => (
                          <View
                            key={d.date}
                            style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 6, gap: 2 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Text style={{ color: c.text, fontWeight: '600', flex: 1 }}>{d.date}</Text>
                              {d.late ? <Badge label="Late" tone="warning" /> : null}
                              {d.half_day ? <Badge label="Half day" tone="muted" /> : null}
                            </View>
                            <Muted style={{ fontSize: 12 }}>
                              In {hhmm(d.in)} · Out {hhmm(d.out)} · Worked {num(d.worked_hours)} h · OT{' '}
                              {num(d.overtime_hours)} h · Short {num(d.short_hours)} h
                            </Muted>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </ItemCard>
                );
              })}
        </>
      )}
    </Page>
  );
}
