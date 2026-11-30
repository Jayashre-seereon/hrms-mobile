import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { listPatterns } from '@/api/admin/compliance';
import { MastersGate } from '@/features/masters-web/access';
import { Panel, RecordSheet } from '@/features/masters-web/parts';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Muted, Row } from '@/ui/components';
import { Badge, Header, ItemCard, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  attendanceForPeriod,
  savePattern,
  saveWorkConfig,
  usePatterns,
  useWorkConfigs,
  workConfigOf,
} from '@/web/features/attendance/data/attendance-pattern';
import { can, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { periodLabel } from '@/web/features/payroll/data/payroll-engine';

/** The shape the web keeps in its pattern store. */
const stored = (p) => ({
  id: p.id,
  name: p.name,
  workingDays: p.workingDays,
  paidLeaveDays: p.paidLeaveDays,
  lopEnabled: p.lopEnabled,
  weeklyOffs: p.weeklyOffs,
  description: p.description,
  status: p.status,
});

const shiftMonth = (period, step) => {
  const [y, m] = period.split('-').map(Number);
  const d = new Date(y, m - 1 + step, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const workdayText = (w) =>
  `${w.daysPerWeek}d · ${w.hoursPerDay}h · ${w.timesheetRequired ? 'timesheet' : 'no timesheet'}`;

function MonthStepper({ value, onChange }) {
  const c = useColors();
  const arrow = (label, step, hint) => (
    <Pressable
      onPress={() => onChange(shiftMonth(value, step))}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={hint}
      style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8 }}>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {arrow('‹', -1, 'Previous month')}
      <View style={{ alignItems: 'center' }}>
        <Muted style={{ fontSize: 12 }}>Preview month</Muted>
        <Text style={{ color: c.text, fontWeight: '700' }}>{periodLabel(value)}</Text>
      </View>
      {arrow('›', 1, 'Next month')}
    </View>
  );
}

function Assignments() {
  const c = useColors();
  const router = useRouter();
  const me = useCurrentUser();
  const storePatterns = usePatterns();
  const configs = useWorkConfigs();
  const inScope = useScopeMatch();
  const directory = useDirectory();
  const employees = directory.filter((e) => inScope(e.orgId, null, e.branch));
  const editable = can(me.role, 'employee.manage');
  const [period, setPeriod] = useState('2026-07');
  const [detail, setDetail] = useState(null);
  const [viewId, setViewId] = useState(null);

  // Server patterns are also written into the local store, so assignments and payroll keep resolving them.
  const q = useQuery({ queryKey: ['admin', 'compliance', 'patterns'], queryFn: listPatterns });
  useEffect(() => {
    q.data?.forEach((p) => savePattern(stored(p)));
  }, [q.data]);
  const apiIds = new Set((q.data ?? []).map((p) => p.id));
  // Once loaded: the server's patterns. If the server could not be reached: the local list.
  const patterns = q.data ? storePatterns.filter((p) => apiIds.has(p.id)) : q.isError ? storePatterns : [];
  const usageOf = (id) => employees.filter((e) => workConfigOf(e.id).patternId === id).length;
  const view = patterns.find((p) => p.id === viewId);

  const rows = employees.map((e) => {
    const config = configs.find((x) => x.empId === e.id) ?? workConfigOf(e.id);
    const pattern = storePatterns.find((x) => x.id === config.patternId) ?? storePatterns[0];
    const attendance = attendanceForPeriod(e.id, period);
    const lop = pattern.lopEnabled
      ? Math.max(attendance.absent + attendance.paidLeave - pattern.paidLeaveDays, 0)
      : 0;
    return { employee: e, config, pattern, attendance, lop };
  });

  const assign = (employee, config, patternId) => {
    saveWorkConfig({ empId: employee.id, patternId, workday: config.workday, updatedBy: me.name });
    Alert.alert('Attendance pattern', `${employee.name} → ${storePatterns.find((x) => x.id === patternId)?.name}`);
  };

  return (
    <>
      <Panel
        title="Attendance patterns"
        subtitle="How many days are payable, how many absences are paid, and whether extra absences deduct pay.">
        {q.isLoading ? <Muted>Loading patterns…</Muted> : null}
        {q.isError ? <ErrorText>{errorMessage(q.error, 'Unable to load attendance patterns')}</ErrorText> : null}
        <Button
          title={editable ? 'Add or edit patterns' : 'Open attendance patterns'}
          variant="outline"
          onPress={() => router.push('/admin/compliance/patterns')}
        />
      </Panel>
      {patterns.map((p) => (
        <ItemCard
          key={p.id}
          title={p.name}
          badge={<Badge label={p.lopEnabled ? 'LOP applies' : 'No LOP'} tone={p.lopEnabled ? 'danger' : 'success'} />}
          lines={[`Working days: ${p.workingDays} · Assigned: ${usageOf(p.id)} emp.`, p.description]}
          onPress={() => setViewId(p.id)}
        />
      ))}

      <Panel
        title="Employee assignments & workday overrides"
        subtitle="Pattern per employee plus an optional per-employee workday configuration layered on the branch default (5 days · 8 h · timesheet required).">
        <MonthStepper value={period} onChange={setPeriod} />
        {rows.length ? null : <Muted>No employees to show.</Muted>}
      </Panel>
      {rows.map((r) => {
        const { employee: e, config, attendance: a, lop } = r;
        const listed = patterns.some((x) => x.id === config.patternId)
          ? patterns
          : [...patterns, ...storePatterns.filter((x) => x.id === config.patternId)];
        return (
          <ItemCard
            key={e.id}
            title={e.name}
            badge={<Badge label={`LOP ${lop}`} tone={lop > 0 ? 'danger' : 'success'} />}
            lines={[
              `${e.id} · ${e.dept}`,
              `Workday: ${config.workday ? workdayText(config.workday) : 'Branch default'}`,
              `Attendance (P / L / A): ${a.present} / ${a.paidLeave} / ${a.absent} (${a.source === 'Attendance register' ? 'register' : 'summary'})`,
              `Projected LOP days: ${lop}`,
              `Updated: ${config.updatedOn} · ${config.updatedBy}`,
            ]}>
            <View style={{ gap: 10, paddingTop: 8 }}>
              {editable ? (
                <Select
                  label="Pattern"
                  value={config.patternId}
                  options={listed.map((x) => ({ value: x.id, label: x.name }))}
                  onChange={(v) => assign(e, config, v)}
                />
              ) : (
                <Row label="Pattern" value={r.pattern.name} />
              )}
              <Pressable onPress={() => setDetail(r)} accessibilityRole="button" hitSlop={8}>
                <Text style={{ color: c.primary, fontWeight: '700' }}>View details</Text>
              </Pressable>
            </View>
          </ItemCard>
        );
      })}

      {view ? (
        <RecordSheet
          visible
          title="View attendance pattern"
          subtitle="Attendance pattern details. Use Edit to make changes."
          onClose={() => setViewId(null)}
          action={editable && apiIds.has(view.id) ? 'Edit' : undefined}
          onAction={() => {
            setViewId(null);
            router.push(`/admin/compliance/pattern-form?id=${encodeURIComponent(view.id)}`);
          }}
          sections={[
            {
              items: [
                ['Name', view.name],
                ['Working days / month', view.workingDays ?? 0],
                ['Weekly offs / month', view.weeklyOffs ?? 0],
                ['Deduct beyond paid days (Loss of Pay)', !!view.lopEnabled],
                ['Description', view.description],
              ],
            },
          ]}
        />
      ) : null}
      {detail ? (
        <RecordSheet
          visible
          title={detail.employee.name}
          subtitle={`${detail.employee.id} · ${detail.employee.dept} · ${periodLabel(period)}`}
          badges={
            <>
              <Badge label={detail.pattern.name} tone="muted" />
              <Badge label={`${detail.lop} projected LOP day(s)`} tone={detail.lop > 0 ? 'danger' : 'success'} />
            </>
          }
          onClose={() => setDetail(null)}
          sections={[
            {
              title: 'Employee',
              items: [
                ['Name', detail.employee.name],
                ['Employee ID', detail.employee.id],
                ['Department', detail.employee.dept],
              ],
            },
            {
              title: 'Attendance pattern',
              items: [
                ['Pattern', detail.pattern.name],
                ['Working Days', detail.pattern.workingDays],
                ['Paid Leave Days', detail.pattern.paidLeaveDays],
                ['LOP applies', detail.pattern.lopEnabled],
                ['Weekly offs (pattern)', detail.pattern.weeklyOffs],
                ['Pattern Description', detail.pattern.description],
              ],
            },
            {
              title: 'Workday configuration',
              items: [
                [
                  'Workday',
                  detail.config.workday
                    ? `${detail.config.workday.daysPerWeek} days · ${detail.config.workday.hoursPerDay} h · ${detail.config.workday.timesheetRequired ? 'timesheet required' : 'no timesheet'}`
                    : 'Branch default',
                ],
                ['Week Offs', detail.config.workday?.weekOffs ?? []],
                ['Workday Note', detail.config.workday?.note ?? ''],
                ['Updated On', detail.config.updatedOn],
                ['Updated By', detail.config.updatedBy],
              ],
            },
            {
              title: 'Attendance for period',
              items: [
                ['Period', periodLabel(period)],
                ['Days In Month', detail.attendance.daysInMonth],
                ['Present', detail.attendance.present],
                ['Paid leave', detail.attendance.paidLeave],
                ['Absent', detail.attendance.absent],
                ['Weekly Offs', detail.attendance.weeklyOffs],
                ['Holidays', detail.attendance.holidays],
                ['Source', detail.attendance.source],
                ['Projected LOP days', detail.lop],
              ],
            },
          ]}
        />
      ) : null}
    </>
  );
}

/** Master Data → Attendance patterns & overrides: assignments panel of the web PatternsTab. */
export default function PatternAssignmentsScreen() {
  return (
    <MastersGate section="patterns" title="Assignments & overrides">
      <Page>
        <Header title="Assignments & overrides" />
        <Assignments />
      </Page>
    </MastersGate>
  );
}
