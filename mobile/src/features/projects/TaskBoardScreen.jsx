/** The task register (web TaskBoard): Task Management (/org/tasks) and My Tasks (/emp/tasks). */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Field, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Header, Page, Select } from '@/ui/kit';
import { can } from '@/web/features/auth/data/auth-session';
import { useProjects } from '@/web/features/projects/data/project-data';
import {
  dueDateClass,
  isDelayed,
  statusToneClass,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '@/web/features/projects/data/task-data';
import { exportCsv, exportReportPdf } from '@/web/lib/export-utils';
import { nameOf, toneOf, useBoard } from './logic';
import { Buttons, Kpis } from './parts';
import { TaskCard } from './TaskCard';

const COLUMNS = [
  'Task',
  'Name',
  'Project',
  'Assignees',
  'Team task',
  'Concerned manager',
  'Priority',
  'Start',
  'End',
  'Due',
  'Est. delivery',
  'Est. hrs',
  'Logged hrs',
  'Progress %',
  'Status',
];

export function TaskBoardScreen({ portal }) {
  const router = useRouter();
  const org = portal !== 'emp';
  const title = org ? 'Task Management' : 'My Tasks';
  const { me, tasks, scopeEmployeeId, canCreate } = useBoard(portal);
  const projects = useProjects();
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [project, setProject] = useState('all');
  const [q, setQ] = useState('');
  // Creating / assigning tasks is a manager-level action (same gate the Projects workspace applies).
  const mayCreate = canCreate && can(me.role, 'task.assign');
  const base = org ? '/admin/tasks' : '/my-tasks';

  const rows = tasks.filter(
    (t) =>
      (status === 'all' || t.status === status) &&
      (priority === 'all' || t.priority === priority) &&
      (project === 'all' || (project === 'none' ? !t.projectId : t.projectId === project)) &&
      (!q ||
        `${t.id} ${t.name} ${t.description} ${t.assignees.map(nameOf).join(' ')} ${t.concernedManager ?? ''} ${t.client ?? ''}`
          .toLowerCase()
          .includes(q.toLowerCase())),
  );
  const kpi = {
    total: tasks.length,
    active: tasks.filter((t) => t.status === 'In Progress').length,
    done: tasks.filter((t) => t.status === 'Completed').length,
    overdue: tasks.filter(isDelayed).length,
    pending: tasks.filter((t) => t.approval === 'Pending').length,
  };
  const projectLabel = (t) => {
    const p = projects.find((x) => x.id === t.projectId);
    return p ? `${p.code} · ${p.name}` : 'Miscellaneous';
  };
  const reportRows = () =>
    rows.map((t) => [
      t.id,
      t.name,
      projectLabel(t),
      t.assignees.map(nameOf).join(', '),
      t.teamTask ? 'Yes' : 'No',
      t.concernedManager ?? '—',
      t.priority,
      t.startDate,
      t.endDate,
      t.dueDate,
      t.deadline.replace('T', ' '),
      t.estimatedHours,
      t.loggedHours,
      Math.round(t.progress),
      t.status,
    ]);
  const downloadPdf = () =>
    exportReportPdf({
      // The web titles this register "Task Management" in both portals.
      title: 'Task Management — Register',
      subtitle: scopeEmployeeId
        ? `Tasks assigned to ${nameOf(scopeEmployeeId)}`
        : 'All assigned tasks with effort and progress',
      filters: [
        { label: 'Status', value: status === 'all' ? 'All statuses' : status },
        { label: 'Priority', value: priority === 'all' ? 'All priorities' : priority },
        {
          label: 'Project',
          value:
            project === 'all'
              ? 'All projects'
              : project === 'none'
                ? 'Miscellaneous'
                : (projects.find((p) => p.id === project)?.name ?? project),
        },
      ],
      summary: [
        { label: 'Total', value: String(kpi.total) },
        { label: 'In progress', value: String(kpi.active) },
        { label: 'Completed', value: String(kpi.done) },
        { label: 'Overdue', value: String(kpi.overdue) },
      ],
      columns: COLUMNS,
      rows: reportRows(),
    });

  return (
    <Page>
      <Header title={title} />
      <Muted>
        {org
          ? 'Detailed tasks — what, why, who (individual or team), concerned project / manager / person, timeline, estimated delivery, deliverables and checklist. Tasks linked to a project also show in Projects & Assignments.'
          : 'Tasks assigned to you. Update status, log hours and post progress notes.'}
      </Muted>
      <Kpis
        items={[
          { icon: 'list-outline', label: 'Total Tasks', value: kpi.total },
          { icon: 'time-outline', label: 'In Progress', value: kpi.active, tone: 'gold' },
          { icon: 'checkmark-circle-outline', label: 'Completed', value: kpi.done },
          {
            icon: 'alarm-outline',
            label: org ? `Overdue · ${kpi.pending} updates to approve` : 'Overdue',
            value: kpi.overdue,
            tone: kpi.overdue ? 'danger' : 'info',
          },
        ]}
      />
      {mayCreate ? <Button title="New Task" onPress={() => router.push(`${base}/new`)} /> : null}

      <Field label="Search" value={q} onChangeText={setQ} placeholder="Search tasks, people, client…" />
      <Select
        label="Project"
        value={project}
        onChange={setProject}
        options={[
          { value: 'all', label: 'All projects' },
          { value: 'none', label: 'Miscellaneous only' },
          ...projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
        ]}
      />
      <ChipRow
        value={status}
        onChange={setStatus}
        options={[{ value: 'all', label: 'All statuses' }, ...TASK_STATUSES.map((s) => ({ value: s, label: s }))]}
      />
      <Select
        label="Priority"
        value={priority}
        onChange={setPriority}
        options={[
          { value: 'all', label: 'All priorities' },
          ...TASK_PRIORITIES.map((s) => ({ value: s, label: s })),
        ]}
      />
      <Muted>
        {rows.length} of {tasks.length}
      </Muted>
      <Buttons>
        <Button key="csv" title="CSV" variant="outline" onPress={() => exportCsv('tasks', COLUMNS, reportRows())} />
        <Button key="pdf" title="PDF" variant="outline" onPress={downloadPdf} />
      </Buttons>

      {rows.map((t) => (
        <TaskCard
          key={t.id}
          task={t}
          project={projectLabel(t)}
          status={toneOf(statusToneClass(t))}
          dueTone={toneOf(dueDateClass(t))}
          delayed={isDelayed(t)}
          badges={[
            ...(t.attachment || t.attachments?.length ? [{ label: 'Attachment', tone: 'muted' }] : []),
            ...(t.approval === 'Pending' ? [{ label: 'Update pending', tone: 'warning' }] : []),
          ]}
          onPress={() => router.push(`${base}/${t.id}`)}
        />
      ))}
      {rows.length === 0 ? <Muted>No tasks match the current filters.</Muted> : null}
    </Page>
  );
}
