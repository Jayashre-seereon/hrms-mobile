/** The detailed task form fields (web TaskPieces → TaskFields), also embedded in the new-project form. */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Field, Muted } from '@/ui/components';
import { DateField, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useManagerMap } from '@/web/features/organization/data/manager-data';
import { useProjects } from '@/web/features/projects/data/project-data';
import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_PURPOSES, todayIso } from '@/web/features/projects/data/task-data';
import { nameOf, taskDraftErrors, uid, useScopedEmployees } from './logic';
import {
  AttachmentsField,
  Check,
  DateTimeField,
  LinkEditor,
  minDate,
  OptionalDate,
  PeopleMultiSelect,
  PersonSelect,
  Section,
  Strong,
} from './parts';

const opt = (list) => list.map((x) => ({ value: x, label: x }));

export function TaskFields({ d, set, lockProject, restrictAssignees, showErrors = false }) {
  const c = useColors();
  // Inline errors appear only after the first submit attempt (showErrors).
  const errs = showErrors ? taskDraftErrors(d) : {};
  // Only people in the working scope (company / branch) — never another company's employees.
  const directory = useScopedEmployees();
  const projects = useProjects();
  const managerMap = useManagerMap();
  const people = restrictAssignees ? directory.filter((e) => restrictAssignees.includes(e.id)) : directory;
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const project = projects.find((p) => p.id === d.projectId);
  // Default the concerned manager to the project manager or the first assignee's reporting manager.
  const suggestedManager = project?.managerId ?? (d.assignees[0] ? managerMap[d.assignees[0]] : undefined);

  return (
    <View style={{ gap: 16 }}>
      <Section n={1} title="What is the task">
        <Field
          label="Task name *"
          maxLength={120}
          value={d.name}
          onChangeText={(v) => set({ name: v })}
          placeholder="e.g. Build account-balance reconciliation service"
          error={errs.name}
        />
        <Field
          label="Short description"
          multiline
          value={d.description}
          onChangeText={(v) => set({ description: v })}
          placeholder="One or two lines — what needs to be done"
          error={errs.description}
        />
        <View style={{ gap: 4 }}>
          <Field
            label="Details"
            multiline
            value={d.details}
            onChangeText={(v) => set({ details: v })}
            error={errs.details}
          />
          <Muted style={{ fontSize: 12 }}>Scope, approach, references — everything the assignee needs</Muted>
        </View>
        <Select label="Purpose *" value={d.purpose} onChange={(v) => set({ purpose: v })} options={opt(TASK_PURPOSES)} />
        <Select label="Category" value={d.category} onChange={(v) => set({ category: v })} options={opt(TASK_CATEGORIES)} />
        <View style={{ gap: 4 }}>
          {lockProject ? (
            <Field
              label="Concerned project"
              value={project ? `${project.code} · ${project.name}` : 'This project (being created)'}
              editable={false}
            />
          ) : (
            <Select
              label="Concerned project"
              value={d.projectId ?? 'none'}
              onChange={(v) =>
                set({
                  projectId: v === 'none' ? null : v,
                  client: v === 'none' ? d.client : (projects.find((p) => p.id === v)?.client ?? d.client),
                })
              }
              options={[
                { value: 'none', label: 'Miscellaneous (no project)' },
                ...projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
              ]}
            />
          )}
          <Muted style={{ fontSize: 12 }}>
            {lockProject
              ? 'Fixed — this task belongs to this project'
              : 'Leave as Miscellaneous for stand-alone work'}
          </Muted>
        </View>
        <Field
          label="Client"
          value={d.client}
          onChangeText={(v) => set({ client: v })}
          placeholder={project?.client ?? 'Internal'}
        />
        <Select label="Priority" value={d.priority} onChange={(v) => set({ priority: v })} options={opt(TASK_PRIORITIES)} />
        <View style={{ gap: 4 }}>
          <Field
            label="Tags"
            value={d.tags}
            onChangeText={(v) => set({ tags: v })}
            placeholder="backend, uat, client"
            autoCapitalize="none"
          />
          <Muted style={{ fontSize: 12 }}>comma separated</Muted>
        </View>
      </Section>

      <Section n={2} title="Who" sub="Assignees, whether it is a team task, and the people concerned">
        <PeopleMultiSelect
          label="Assign to (one or many) *"
          people={people}
          value={d.assignees}
          onChange={(v) => set({ assignees: v })}
          error={errs.assignees}
        />
        <Check
          checked={d.teamTask}
          onChange={(v) => set({ teamTask: v })}
          label="This is a team task (shared ownership, one progress)"
        />
        <Field
          label={d.teamTask ? 'Team / squad name *' : 'Team / squad name'}
          value={d.teamName}
          editable={d.teamTask}
          onChangeText={(v) => set({ teamName: v })}
          placeholder="e.g. Ledger squad"
          error={errs.teamName}
        />
        <PersonSelect
          label="Concerned manager"
          value={d.concernedManagerId}
          onChange={(id) => set({ concernedManagerId: id })}
          hint={suggestedManager && !d.concernedManagerId ? `Suggested: ${nameOf(suggestedManager)}` : undefined}
        />
        <PersonSelect
          label="Concerned person (reviewer / client-side owner / SME)"
          value={d.concernedPersonId}
          onChange={(id) => set({ concernedPersonId: id })}
        />
      </Section>

      <Section n={3} title="Timeline & effort">
        <DateField label="Start date *" value={d.startDate} onChange={(v) => set({ startDate: v })} error={errs.startDate} />
        <OptionalDate
          label="End date"
          value={d.endDate}
          min={d.startDate}
          onChange={(v) => set({ endDate: v })}
          error={errs.endDate}
        />
        <DateField
          label="Due date *"
          value={d.dueDate}
          minimumDate={minDate(d.startDate)}
          onChange={(v) => set({ dueDate: v, deadline: d.deadline || (v ? `${v}T18:00` : '') })}
          error={errs.dueDate}
        />
        <DateTimeField
          label="Est. delivery (date & time)"
          value={d.deadline}
          onChange={(v) => set({ deadline: v })}
          fallbackDate={d.dueDate || d.startDate || todayIso()}
        />
        <Field
          label="Estimated hours"
          keyboardType="decimal-pad"
          value={d.estimatedHours}
          onChangeText={(v) => set({ estimatedHours: v })}
          error={errs.estimatedHours}
        />
        <Check checked={d.billable} onChange={(v) => set({ billable: v })} label="Billable" />
      </Section>

      <Section n={4} title="Deliverables, checklist, links & documents">
        <Field
          label="Deliverables"
          multiline
          value={d.deliverables}
          onChangeText={(v) => set({ deliverables: v })}
          placeholder="What is handed over when done"
        />
        <Field
          label="Acceptance criteria (definition of done)"
          multiline
          value={d.acceptanceCriteria}
          onChangeText={(v) => set({ acceptanceCriteria: v })}
        />
        <View style={{ gap: 8 }}>
          <Strong>Checklist / sub-tasks</Strong>
          {d.checklist.map((item, i) => (
            <View key={item.id} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label={`Sub-task ${i + 1}`}
                  value={item.title}
                  onChangeText={(v) =>
                    set({ checklist: d.checklist.map((x, j) => (j === i ? { ...x, title: v } : x)) })
                  }
                  placeholder="Sub-task"
                />
              </View>
              <Pressable
                onPress={() => set({ checklist: d.checklist.filter((_, j) => j !== i) })}
                accessibilityLabel={`Delete sub-task ${i + 1}`}
                hitSlop={8}
                style={{ height: 48, justifyContent: 'center' }}>
                <Ionicons name="trash-outline" size={20} color={c.danger} />
              </Pressable>
            </View>
          ))}
          <Button
            title="Add sub-task"
            variant="outline"
            onPress={() => set({ checklist: [...d.checklist, { id: uid('CL'), title: '', done: false }] })}
          />
        </View>
        <LinkEditor
          explain
          links={d.links}
          onChange={(links) => set({ links })}
          label={linkLabel}
          setLabel={setLinkLabel}
          url={linkUrl}
          setUrl={setLinkUrl}
          labelHint="Jira / design / doc"
        />
        <AttachmentsField
          value={d.attachments}
          onChange={(v) => set({ attachments: v })}
          label="Documents"
          hint="Specs, references, input files"
        />
      </Section>
    </View>
  );
}
