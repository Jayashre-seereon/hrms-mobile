/** Task detail (web TaskPieces → TaskDetail): facts, checklist, progress update, approval, activity and PDF. */
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentUser, userById } from '@/web/features/auth/data/auth-session';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import { useManagerMap } from '@/web/features/organization/data/manager-data';
import { useProjects } from '@/web/features/projects/data/project-data';
import {
  addTaskUpdate,
  approvalClass,
  approveTaskUpdate,
  canDecideTaskUpdate,
  isDelayed,
  pendingUpdateOf,
  postTaskUpdate,
  priorityClass,
  rejectTaskUpdate,
  statusToneClass,
  TASK_STATUSES,
  toggleChecklist,
  updateTask,
} from '@/web/features/projects/data/task-data';
import { exportReportPdf } from '@/web/lib/export-utils';
import { nameOf, taskLinkFor, toneOf } from './logic';
import { Body, Buttons, Check, Facts, Heading, KV, LinkChips, ProgressLine, Strong, Wrap } from './parts';

function taskPdf(task, project) {
  exportReportPdf({
    title: `Task ${task.id} — ${task.name}`,
    subtitle: `${project ? `${project.code} · ${project.name}` : 'Miscellaneous'} · ${task.priority} · ${task.status} · due ${task.dueDate}`,
    columns: ['Item', 'Detail'],
    rows: [
      ['Description', task.description],
      ['Details', task.details ?? '—'],
      ['Purpose / category', `${task.purpose ?? '—'} · ${task.category ?? '—'}`],
      ['Assignees', task.assignees.map(nameOf).join(', ')],
      ['Team task', task.teamTask ? `Yes${task.teamName ? ` — ${task.teamName}` : ''}` : 'No'],
      ['Concerned manager', task.concernedManager ?? '—'],
      ['Concerned person', task.concernedPerson ?? '—'],
      [
        'Timeline',
        `${task.startDate} → ${task.endDate} · due ${task.dueDate} · delivery ${task.deadline.replace('T', ' ')}`,
      ],
      ['Effort', `${task.loggedHours} / ${task.estimatedHours} h · ${task.progress} %`],
      ['Deliverables', task.deliverables ?? '—'],
      ['Acceptance criteria', task.acceptanceCriteria ?? '—'],
      ['Checklist', (task.checklist ?? []).map((c) => `${c.done ? '✓' : '○'} ${c.title}`).join('; ') || '—'],
      ['Links', (task.links ?? []).map((l) => `${l.label}: ${l.url}`).join('; ') || '—'],
      ...task.updates.map((u) => [
        `Update ${u.at} · ${u.by}`,
        `${u.note}${u.hours !== undefined ? ` · ${u.hours} h` : ''}${u.progress !== undefined ? ` · ${u.progress} %` : ''}`,
      ]),
    ],
  });
}

export function TaskDetailScreen({ task, mode: requestedMode, onEdit }) {
  const c = useColors();
  const me = useCurrentUser();
  const managerMap = useManagerMap();
  const project = useProjects().find((p) => p.id === task.projectId);
  const [note, setNote] = useState('');
  const [hours, setHours] = useState(String(task.loggedHours));
  const [progress, setProgress] = useState(String(task.progress));
  const [status, setStatus] = useState(task.status);
  const [reason, setReason] = useState('');
  const isAssignee = task.assignees.includes(me.id);
  // An assignee never manages their own task: they post progress for approval like everyone else.
  const mode = requestedMode === 'manage' && isAssignee ? 'self' : requestedMode;
  const pending = pendingUpdateOf(task);
  const mayDecide = mode === 'manage' && canDecideTaskUpdate(task, me.id, me.name);
  // Whoever approves: the concerned manager, else the creator, else the poster's reporting manager — never the
  // poster themselves or another assignee of the task.
  const approverId = [task.concernedManagerId, task.createdById, managerMap[me.id] ?? userById(me.id)?.managerId].find(
    (id) => id && id !== me.id && !task.assignees.includes(id),
  );
  const pct = Math.max(0, Math.min(100, Number(progress) || 0));
  const hrs = Math.max(0, Number(hours) || 0);
  const files = [...new Set([...(task.attachments ?? []), ...(task.attachment ? [task.attachment] : [])])];

  const save = () => {
    updateTask(task.id, { status, progress: status === 'Completed' ? 100 : pct, loggedHours: hrs });
    if (note.trim()) addTaskUpdate(task.id, me.name, note.trim());
    setNote('');
    Alert.alert('Tasks', 'Task updated');
  };
  const post = () => {
    const p = status === 'Completed' ? 100 : pct;
    const st = status === 'Not Started' && p > 0 ? 'In Progress' : status;
    postTaskUpdate(task.id, me.name, note.trim(), { hours: hrs, progress: p, status: st, byId: me.id });
    pushAlert({
      empId: approverId,
      kind: 'general',
      to: taskLinkFor(approverId, task.projectId),
      title: `Task update to approve — ${task.name}`,
      body: `${me.name}: ${note.trim()} · ${p} % · ${hrs} h.`,
    });
    setNote('');
    Alert.alert('Tasks', 'Update posted — awaiting manager approval');
  };

  return (
    <Page>
      <Header title={task.id} />
      <Card style={{ gap: 8 }}>
        <Heading style={{ fontSize: 17 }}>{task.name}</Heading>
        <Muted style={{ fontSize: 12 }}>
          {task.id} · {project ? `${project.code} · ${project.name}` : 'Miscellaneous task'} · created by{' '}
          {task.createdBy}
          {task.createdOn ? ` on ${task.createdOn}` : ''}
        </Muted>
        <Wrap>
          <Badge label={task.priority} tone={toneOf(priorityClass(task.priority))} />
          <Badge label={task.status} tone={toneOf(statusToneClass(task))} />
          <Badge label={`Update: ${task.approval}`} tone={toneOf(approvalClass(task.approval))} />
          {task.teamTask ? (
            <Badge label={`Team task${task.teamName ? ` · ${task.teamName}` : ''}`} tone="muted" />
          ) : null}
          {task.purpose ? <Badge label={task.purpose} tone="muted" /> : null}
          {task.category ? <Badge label={task.category} tone="muted" /> : null}
          {task.billable === false ? <Badge label="Non-billable" tone="muted" /> : null}
        </Wrap>
        {task.description ? <Body>{task.description}</Body> : null}
        {task.details ? (
          <View style={{ backgroundColor: c.mutedBg, borderRadius: 10, padding: 10 }}>
            <Body>{task.details}</Body>
          </View>
        ) : null}
      </Card>

      <Facts
        items={[
          ['Start', task.startDate],
          ['End', task.endDate],
          ['Due', task.dueDate, isDelayed(task)],
          ['Est. delivery', task.deadline.replace('T', ' ')],
        ]}
      />

      <Card style={{ gap: 8 }}>
        <Muted style={{ fontSize: 12 }}>
          Progress · {task.loggedHours} / {task.estimatedHours} h logged
        </Muted>
        <ProgressLine value={task.progress} />
      </Card>

      <Card>
        <KV
          items={[
            ['Assignees', task.assignees.map(nameOf).join(', ')],
            ['Concerned manager', task.concernedManager ?? '—'],
            ['Concerned person', task.concernedPerson ?? '—'],
            ['Client', task.client ?? project?.client ?? '—'],
            ['Deliverables', task.deliverables ?? '—'],
            ['Acceptance criteria', task.acceptanceCriteria ?? '—'],
            ['Tags', (task.tags ?? []).join(', ') || '—'],
          ]}
        />
      </Card>

      {task.checklist?.length ? (
        <Card style={{ gap: 4 }}>
          <Heading>Checklist</Heading>
          {task.checklist.map((item) => (
            <Check
              key={item.id}
              checked={item.done}
              strike
              disabled={!(isAssignee || mode === 'manage')}
              onChange={() => toggleChecklist(task.id, item.id)}
              label={item.title}
            />
          ))}
        </Card>
      ) : null}

      <LinkChips links={task.links ?? []} files={files} />

      {isAssignee || mode === 'manage' ? (
        <Card style={{ gap: 12 }}>
          <Heading>
            {mode === 'manage' ? 'Update task' : 'Post my progress (goes to the manager for approval)'}
          </Heading>
          <Select
            label="Status"
            value={status}
            onChange={setStatus}
            options={TASK_STATUSES.map((s) => ({ value: s, label: s }))}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field label="Progress (%)" keyboardType="number-pad" value={progress} onChangeText={setProgress} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Hours logged (total)" keyboardType="decimal-pad" value={hours} onChangeText={setHours} />
            </View>
          </View>
          <Field
            label="Note"
            multiline
            value={note}
            onChangeText={setNote}
            placeholder="What changed on this task?"
          />
          {mode === 'manage' ? (
            <Button title="Save" onPress={save} />
          ) : (
            <>
              {!approverId ? (
                <Text style={{ color: c.danger, fontSize: 12 }}>
                  No approver — set a concerned manager or reporting manager first.
                </Text>
              ) : null}
              <Button title="Post update" disabled={!note.trim() || !approverId} onPress={post} />
            </>
          )}
        </Card>
      ) : null}

      {mayDecide ? (
        <Card style={{ gap: 10, borderColor: c.gold }}>
          <Heading>Pending update from {pending?.by ?? '—'}</Heading>
          <Body>{pending?.note}</Body>
          <Muted style={{ fontSize: 12 }}>
            {pending?.hours ?? '—'} h · {pending?.progress ?? '—'} % · {pending?.status ?? '—'}
          </Muted>
          <Field label="Reason if rejecting" value={reason} onChangeText={setReason} placeholder="Reason if rejecting" />
          <Buttons>
            <Button
              key="reject"
              title="Reject"
              variant="outline"
              disabled={!reason.trim()}
              onPress={() => {
                if (rejectTaskUpdate(task.id, me.name, reason.trim(), me.id)) {
                  setReason('');
                  Alert.alert('Tasks', 'Update rejected');
                }
              }}
            />
            <Button
              key="approve"
              title="Approve"
              onPress={() => {
                Alert.alert(
                  'Tasks',
                  approveTaskUpdate(task.id, me.name, me.id) ? 'Update approved' : 'No pending update to approve',
                );
              }}
            />
          </Buttons>
        </Card>
      ) : null}

      {task.updates.length ? (
        <View style={{ gap: 8 }}>
          <Heading>Activity</Heading>
          {task.updates.map((u, i) => (
            <Card key={i} style={{ gap: 3, padding: 12 }}>
              <Muted style={{ fontSize: 12 }}>
                {u.at} · {u.by}
                {u.hours !== undefined ? ` · ${u.hours} h` : ''}
                {u.progress !== undefined ? ` · ${u.progress} %` : ''}
                {u.status ? ` · ${u.status}` : ''}
              </Muted>
              <Strong style={{ fontWeight: '400' }}>{u.note}</Strong>
            </Card>
          ))}
        </View>
      ) : null}

      {onEdit ? <Button title="Edit task details" variant="outline" onPress={onEdit} /> : null}
      <Button title="Task PDF" variant="outline" onPress={() => taskPdf(task, project)} />
    </Page>
  );
}
