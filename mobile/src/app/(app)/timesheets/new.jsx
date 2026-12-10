import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import {
  batchFillTimesheet,
  correctAndResubmit,
  getMyTimesheetSummary,
  getTimesheetFormats,
  getTimesheetMeta,
} from '@/api/timesheets';
import { CONTRACTED_HOURS, hoursBetween, newRow, TimesheetRow } from '@/features/self/TimesheetRow';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Muted } from '@/ui/components';
import { DateField, Header, Page, Select, toISODate } from '@/ui/kit';
import { useColors } from '@/ui/theme';

// Fallbacks when /timesheets/meta has no lists (same idea as the web's PROJECTS / TASK_STATUSES).
const DEFAULT_TASK_STATUSES = ['Not Started', 'In Progress', 'Completed', 'Blocked'];
const DEFAULT_PROJECTS = ['Internal — General'];
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hhmm = (t) => (t ? String(t).slice(0, 5) : '');

/** Monday-based week containing `iso`. */
function weekDays(iso) {
  const d = new Date(`${iso}T00:00:00`);
  if (!iso || Number.isNaN(d.getTime())) return [];
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return DAY_LABELS.map((label, i) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    return { iso: toISODate(day), label };
  });
}

/**
 * Fill timesheet (web: the "Fill Timesheet" dialog → POST /timesheets/me/entries with status "Submitted" or "Draft"),
 * or correct & resubmit a Rejected entry (PUT /timesheets/me/entries/{id}) when opened with ?entry=<json>. As on the
 * web, a Draft is not opened here (the list offers a Draft only "Submit").
 */
export default function NewTimesheetScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { entry: entryParam } = useLocalSearchParams();
  const entry = useMemo(() => {
    try {
      return entryParam ? JSON.parse(entryParam) : null;
    } catch {
      return null;
    }
  }, [entryParam]);
  const meta = useQuery({ queryKey: ['timesheets', 'meta'], queryFn: getTimesheetMeta });
  const formats = useQuery({ queryKey: ['timesheets', 'formats'], queryFn: getTimesheetFormats });
  const history = useQuery({ queryKey: ['timesheets', 'me'], queryFn: () => getMyTimesheetSummary() });
  const projects = meta.data?.projects?.length ? meta.data.projects : DEFAULT_PROJECTS;
  const taskStatuses = meta.data?.task_statuses?.length ? meta.data.task_statuses : DEFAULT_TASK_STATUSES;
  const [formatName, setFormatName] = useState('');
  const format = (formats.data ?? []).find((f) => f.name === formatName) ?? (formats.data ?? [])[0];
  const shows = (f) => !format || (Array.isArray(format.fields) && format.fields.includes(f));
  const timed = entry
    ? Boolean(entry.start_time && entry.end_time)
    : shows('Start Time') && shows('End Time');
  const weekly = !entry && Boolean(format) && format.frequency !== 'Daily';

  const today = toISODate(new Date());
  const [date, setDate] = useState(entry?.date ?? today);
  const [weekOf, setWeekOf] = useState(today);
  const [picked, setPicked] = useState([]);
  const [rowsByDay, setRowsByDay] = useState({});
  const [blank] = useState(() =>
    newRow(
      entry
        ? {
            project: entry.project ?? '',
            task: entry.task ?? '',
            description: entry.description ?? '',
            start: hhmm(entry.start_time),
            end: hhmm(entry.end_time),
            hours: entry.hours != null ? String(entry.hours) : '',
            taskStatus: entry.task_status ?? 'In Progress',
            billable: entry.billable ?? true,
          }
        : {},
    ),
  );

  const days = weekDays(weekOf);
  const activeDays = weekly ? picked : date ? [date] : [];
  const rowsFor = (day) => rowsByDay[day] ?? [blank];
  const setRows = (day, fn) => setRowsByDay((all) => ({ ...all, [day]: fn(all[day] ?? [blank]) }));

  const hoursOf = (r) => (timed ? hoursBetween(r.start, r.end) : Number(r.hours) || 0);
  const toTask = (r) => {
    const project = r.project || projects[0];
    return {
      project,
      billable: r.billable && !project.startsWith('Internal'),
      task: r.task.trim(),
      description: r.description.trim(),
      start_time: timed && r.start ? r.start : null,
      end_time: timed && r.end ? r.end : null,
      hours: hoursOf(r),
      task_status: r.taskStatus || 'In Progress',
    };
  };

  /** Every entry already on the server (rejected ones are not worked hours). */
  const logged = (history.data?.grouped_history ?? []).flatMap((g) =>
    (g.entries ?? []).map((e) => ({ ...e, date: e.date ?? g.date })),
  );
  const loggedOn = (day) =>
    logged
      .filter((e) => e.date === day && e.status !== 'Rejected' && e.id !== entry?.id)
      .reduce((s, e) => s + (Number(e.hours) || 0), 0);

  const filled = activeDays.flatMap((day) =>
    rowsFor(day)
      .filter((r) => r.task.trim() && hoursOf(r) > 0)
      .map((r) => ({ day, r })),
  );
  const total = filled.reduce((s, x) => s + hoursOf(x.r), 0);

  const entryProblem = () => {
    const row = rowsFor(date)[0];
    const h = hoursOf(row);
    if (!row.task.trim()) return 'Task name is required.';
    if (!(h > 0 && h <= 24))
      return timed ? 'End time must be after the start time.' : 'Hours must be between 0 and 24.';
    const others = loggedOn(date);
    if (others + h > 24) return `A day cannot exceed 24 h (already ${others.toFixed(2)} h logged on ${date}).`;
    return '';
  };
  // No future dates, end after start, sane manual hours and ≤ 24 h per day including what is already logged.
  const problems = entry
    ? [entryProblem()].filter(Boolean)
    : activeDays.flatMap((day) => {
        const out = [];
        const rows = rowsFor(day);
        if (day > today) out.push(`${day}: timesheets cannot be filled for a future date.`);
        rows.forEach((r, i) => {
          if (timed && r.start && r.end && hoursBetween(r.start, r.end) === 0)
            out.push(`${day} · task ${i + 1}: end time must be after the start time.`);
          if (!timed && r.hours && !(Number(r.hours) > 0 && Number(r.hours) <= 24))
            out.push(`${day} · task ${i + 1}: hours must be between 0 and 24.`);
          if (!r.task.trim() && hoursOf(r) > 0) out.push(`${day} · task ${i + 1}: task name is required.`);
        });
        const before = loggedOn(day);
        const adding = rows.filter((r) => r.task.trim()).reduce((s, r) => s + hoursOf(r), 0);
        if (before + adding > 24)
          out.push(
            `${day}: ${(before + adding).toFixed(2)} h in one day (already logged ${before.toFixed(2)} h) — a day cannot exceed 24 h.`,
          );
        return out;
      });
  const valid = entry ? problems.length === 0 : activeDays.length > 0 && filled.length > 0 && problems.length === 0;

  /** Fills every selected day with a standard 09:30 – 18:30 working day. */
  const quickFill = () => {
    setRowsByDay((all) => {
      const next = { ...all };
      activeDays.forEach((day) => {
        next[day] = [
          newRow({
            task: 'General delivery work',
            description: 'Standard working day — project delivery and reviews.',
            start: '09:30',
            end: '18:30',
            hours: String(CONTRACTED_HOURS),
          }),
        ];
      });
      return next;
    });
    Alert.alert(
      'Timesheets',
      `Quick filled ${activeDays.length} day(s) with a standard ${CONTRACTED_HOURS} h day`,
    );
  };
  /** Copies the tasks of the most recent timesheet into every selected day. */
  const copyLast = () => {
    const dates = logged.map((e) => e.date).sort();
    const latest = dates[dates.length - 1];
    const source = logged.filter((e) => e.date === latest);
    if (!source.length) return Alert.alert('Timesheets', 'No previous timesheet to copy from');
    setRowsByDay((all) => {
      const next = { ...all };
      activeDays.forEach((day) => {
        next[day] = source.map((s) =>
          newRow({
            project: s.project ?? '',
            task: s.task ?? '',
            description: s.description ?? '',
            start: hhmm(s.start_time),
            end: hhmm(s.end_time),
            hours: s.hours != null ? String(s.hours) : '',
            taskStatus: s.task_status ?? 'In Progress',
            billable: s.billable ?? !String(s.project ?? '').startsWith('Internal'),
          }),
        );
      });
      return next;
    });
    Alert.alert('Timesheets', `Copied ${source.length} task(s) from ${latest} into ${activeDays.length} day(s)`);
  };

  const save = useMutation({
    mutationFn: (status) =>
      entry
        ? correctAndResubmit(entry.id, toTask(rowsFor(date)[0]))
        : batchFillTimesheet({
            format_name: format?.name ?? 'Default',
            status,
            days: activeDays
              .map((day) => ({ date: day, tasks: filled.filter((x) => x.day === day).map((x) => toTask(x.r)) }))
              .filter((d) => d.tasks.length),
          }),
    onSuccess: (_res, status) => {
      qc.invalidateQueries({ queryKey: ['timesheets'] });
      Alert.alert(
        'Timesheets',
        entry
          ? 'Timesheet corrected and resubmitted for approval'
          : status === 'Draft'
            ? 'Saved as draft'
            : `${filled.length} task${filled.length > 1 ? 's' : ''} submitted across ${activeDays.length} day${activeDays.length > 1 ? 's' : ''}`,
      );
      router.back();
    },
  });

  return (
    <Page>
      <Header title={entry ? 'Correct & resubmit' : 'Fill timesheet'} />
      <Muted>
        {entry
          ? `${date} · Approver remarks: ${entry.remarks || '—'}`
          : `Fields follow the ${format?.name ?? 'default'} format configured by HR.`}
      </Muted>
      {!entry ? (
        <Card style={{ gap: 16 }}>
          {(formats.data?.length ?? 0) > 0 ? (
            <Select
              label="Timesheet format"
              value={format?.name}
              onChange={setFormatName}
              options={(formats.data ?? []).map((f) => ({
                label: f.frequency ? `${f.name} · ${f.frequency}` : f.name,
                value: f.name,
              }))}
            />
          ) : null}
          {weekly ? (
            <>
              <DateField
                label="Week of"
                value={weekOf}
                onChange={(v) => {
                  setWeekOf(v);
                  setPicked([]);
                }}
              />
              <Muted style={{ fontSize: 12 }}>Select the days you are filling</Muted>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {days.map((d) => {
                  const on = picked.includes(d.iso);
                  return (
                    <Pressable
                      key={d.iso}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      onPress={() => setPicked(on ? picked.filter((x) => x !== d.iso) : [...picked, d.iso].sort())}
                      style={{
                        borderWidth: 1,
                        borderRadius: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderColor: on ? c.primary : c.border,
                        backgroundColor: on ? c.primarySoft : 'transparent',
                      }}>
                      <Text style={{ color: c.text, fontSize: 13, fontWeight: on ? '700' : '400' }}>
                        {on ? '✓ ' : ''}
                        {d.label} {d.iso.slice(5)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : (
            <DateField label="Date *" value={date} onChange={setDate} />
          )}
        </Card>
      ) : null}

      {!entry ? (
        <Card style={{ gap: 10 }}>
          <Button
            title={`Quick Fill (${CONTRACTED_HOURS} h/day)`}
            variant="outline"
            disabled={!activeDays.length}
            onPress={quickFill}
          />
          <Button
            title="Copy Last Timesheet"
            variant="outline"
            disabled={!activeDays.length || !logged.length}
            onPress={copyLast}
          />
          <Muted style={{ fontSize: 12 }}>Applies to every selected day — edit any row afterwards.</Muted>
        </Card>
      ) : null}

      {activeDays.length === 0 && !entry ? (
        <Muted>Select at least one day of the week to start adding tasks.</Muted>
      ) : null}

      {(entry ? [date] : activeDays).map((day) => (
        <View key={day} style={{ gap: 12 }}>
          {!entry ? (
            <Text style={{ color: c.text, fontWeight: '700' }}>
              {weekly ? `${days.find((d) => d.iso === day)?.label} · ` : ''}
              {day} · {rowsFor(day).reduce((s, r) => s + hoursOf(r), 0).toFixed(2)} hrs
            </Text>
          ) : null}
          {rowsFor(day).map((row, i) => (
            <TimesheetRow
              key={row.key}
              row={row}
              index={i}
              projects={projects}
              taskStatuses={taskStatuses}
              shows={entry ? () => true : shows}
              timed={timed}
              onChange={(patch) => setRows(day, (rows) => rows.map((r) => (r.key === row.key ? { ...r, ...patch } : r)))}
              onRemove={
                rowsFor(day).length > 1 ? () => setRows(day, (rows) => rows.filter((r) => r.key !== row.key)) : null
              }
            />
          ))}
          {!entry ? (
            <Button
              title="+ Add another task"
              variant="outline"
              onPress={() => setRows(day, (rows) => [...rows, newRow()])}
            />
          ) : null}
        </View>
      ))}

      {problems.slice(0, 5).map((p) => (
        <ErrorText key={p}>{p}</ErrorText>
      ))}
      {!entry && filled.length ? (
        <Muted>
          Submitting {filled.length} task(s) across {activeDays.length} day(s) · {total.toFixed(2)} hours total
        </Muted>
      ) : null}
      {save.error ? <ErrorText>{errorMessage(save.error, 'Could not save the timesheet.')}</ErrorText> : null}
      <Button
        title={entry ? 'Resubmit' : 'Submit timesheet'}
        onPress={() => save.mutate('Submitted')}
        loading={save.isPending && save.variables === 'Submitted'}
        disabled={!valid || save.isPending}
      />
      {!entry ? (
        <Button
          title="Save as draft"
          variant="outline"
          onPress={() => save.mutate('Draft')}
          loading={save.isPending && save.variables === 'Draft'}
          disabled={!valid || save.isPending}
        />
      ) : null}
    </Page>
  );
}
