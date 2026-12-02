/** One task of a timesheet day (web MyTimesheetsView day editor) and the hour rules shared by the form. */
import { Pressable, Switch, Text, View } from 'react-native';
import { Card, Field, Muted } from '@/ui/components';
import { DateField, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';

/** Contracted hours a day: anything above is overtime, anything below is short hours. */
export const CONTRACTED_HOURS = 8;

export const hoursBetween = (start, end) => {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const mins = eh * 60 + em - (sh * 60 + sm);
  return mins > 0 ? Math.round((mins / 60) * 100) / 100 : 0;
};

let seq = 0;
export const newRow = (patch = {}) => ({
  key: `row-${(seq += 1)}`,
  project: '',
  task: '',
  description: '',
  start: '',
  end: '',
  hours: '',
  taskStatus: 'In Progress',
  billable: true,
  ...patch,
});

/** `shows(field)` follows the timesheet format; `timed` = hours come from start and end time. */
export function TimesheetRow({ row, index, onChange, onRemove, projects, taskStatuses, shows, timed }) {
  const c = useColors();
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: c.text, fontWeight: '700' }}>Task {index + 1}</Text>
        {onRemove ? (
          <Pressable onPress={onRemove} hitSlop={8}>
            <Text style={{ color: c.danger, fontWeight: '600' }}>Remove</Text>
          </Pressable>
        ) : null}
      </View>
      <Select
        label="Project / client"
        value={row.project || projects[0]}
        onChange={(project) => onChange({ project })}
        options={projects.map((p) => ({ label: p, value: p }))}
      />
      <Field
        label="Task name *"
        value={row.task}
        onChangeText={(task) => onChange({ task })}
        placeholder="e.g. Billing revamp — API layer"
      />
      {shows('Description') ? (
        <Field
          label="Description"
          value={row.description}
          onChangeText={(description) => onChange({ description })}
          multiline
        />
      ) : null}
      {timed ? (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <DateField label="Start time" mode="time" value={row.start} onChange={(start) => onChange({ start })} />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label="End time" mode="time" value={row.end} onChange={(end) => onChange({ end })} />
          </View>
        </View>
      ) : (
        <Field
          label="Hours"
          value={row.hours}
          onChangeText={(hours) => onChange({ hours })}
          keyboardType="decimal-pad"
          placeholder="8"
        />
      )}
      {timed ? <Muted>{hoursBetween(row.start, row.end)} hours (auto)</Muted> : null}
      {shows('Status') ? (
        <Select
          label="Task status"
          value={row.taskStatus}
          onChange={(taskStatus) => onChange({ taskStatus })}
          options={taskStatuses.map((s) => ({ label: s, value: s }))}
        />
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: c.text, fontWeight: '600' }}>Billable</Text>
        <Switch value={row.billable} onValueChange={(billable) => onChange({ billable })} />
      </View>
    </Card>
  );
}
