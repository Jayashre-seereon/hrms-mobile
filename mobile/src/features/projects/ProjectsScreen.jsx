/** Projects & Assignments (web ProjectsWorkspace): Projects, Tasks and Updates tabs. */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, Header, ItemCard, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  approvalClass,
  approveTaskUpdate,
  isOverdue,
  pendingUpdateOf,
  PROJECT_STATUSES,
  projectPriorityClass,
  projectProgress,
  projectStatusClass,
  rejectTaskUpdate,
  taskDueClass,
  taskStatusClass,
} from '@/web/features/projects/data/project-data';
import { canDecideTaskUpdate, TASK_STATUSES } from '@/web/features/projects/data/task-data';
import { useTabEnabled } from '@/web/lib/feature-gate';
import { exportCsv, exportReportPdf } from '@/web/lib/export-utils';
import { nameOf, toneOf, useWorkspace } from './logic';
import { Body, Buttons, Kpis, ProgressLine, Strong, Wrap } from './parts';
import { TaskCard } from './TaskCard';

const TASK_COLUMNS = [
  'Task',
  'Name',
  'Project',
  'Assignees',
  'Team task',
  'Concerned manager',
  'Priority',
  'Start',
  'Due',
  'Est. delivery',
  'Est. hrs',
  'Logged hrs',
  'Progress %',
  'Status',
  'Approval',
];
const PROJECT_COLUMNS = [
  'Project',
  'Code',
  'Name',
  'Client',
  'Type',
  'Manager',
  'Department',
  'Phase',
  'Start',
  'End',
  'Priority',
  'Status',
  'Tasks',
  'Progress %',
  'Budget',
];

export function ProjectsScreen({ portal }) {
  const org = portal !== 'emp';
  const path = org ? '/org/projects' : '/emp/projects';
  const base = org ? '/admin/projects' : '/my-projects';
  const router = useRouter();
  const ws = useWorkspace(portal);
  const { me, allProjects, allTasks, projects, tasks, scopeEmployeeId } = ws;

  const [picked, setTab] = useState('projects');
  const [projectQ, setProjectQ] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('all');
  const [taskStatusFilter, setTaskStatusFilter] = useState('all');
  const [taskProjectFilter, setTaskProjectFilter] = useState('all');
  const [taskQ, setTaskQ] = useState('');
  // Web ProjectsWorkspace: Projects needs View on the projects screen, Tasks and Updates View on the tasks screen.
  const showProjects = useTabEnabled(path, 'projects') && ws.canViewProjects;
  const showTasks = useTabEnabled(path, 'tasks') && ws.canViewTasks;
  const showUpdates = useTabEnabled(path, 'updates') && ws.canViewTasks;

  const shownProjects = projects.filter(
    (p) =>
      (projectStatusFilter === 'all' || p.status === projectStatusFilter) &&
      (!projectQ ||
        `${p.name} ${p.code} ${p.client} ${p.manager} ${p.department ?? ''} ${(p.tags ?? []).join(' ')}`
          .toLowerCase()
          .includes(projectQ.toLowerCase())),
  );
  const filteredTasks = tasks.filter(
    (t) =>
      (taskStatusFilter === 'all' || t.status === taskStatusFilter) &&
      (taskProjectFilter === 'all' ||
        (taskProjectFilter === 'misc' ? t.projectId === null : t.projectId === taskProjectFilter)) &&
      (!taskQ ||
        `${t.id} ${t.name} ${t.description} ${t.assignees.map(nameOf).join(' ')} ${t.concernedManager ?? ''}`
          .toLowerCase()
          .includes(taskQ.toLowerCase())),
  );
  const pendingUpdates = tasks.filter((t) => t.approval === 'Pending');
  const taskKpi = {
    total: tasks.length,
    active: tasks.filter((t) => t.status === 'In Progress').length,
    done: tasks.filter((t) => t.status === 'Completed').length,
    overdue: tasks.filter(isOverdue).length,
  };
  const projectKpi = {
    total: projects.length,
    active: projects.filter((p) => p.status === 'Active').length,
    completed: projects.filter((p) => p.status === 'Completed').length,
    milestones: projects.reduce((s, p) => s + (p.milestones ?? []).filter((m) => !m.done).length, 0),
  };
  const projectLabel = (t) =>
    t.projectId ? (allProjects.find((p) => p.id === t.projectId)?.name ?? t.projectId) : 'Miscellaneous';
  const taskRows = () =>
    filteredTasks.map((t) => [
      t.id,
      t.name,
      projectLabel(t),
      t.assignees.map(nameOf).join(', '),
      t.teamTask ? 'Yes' : 'No',
      t.concernedManager ?? '—',
      t.priority,
      t.startDate,
      t.dueDate,
      t.deadline.replace('T', ' '),
      t.estimatedHours,
      t.loggedHours,
      Math.round(t.progress),
      t.status,
      t.approval,
    ]);
  const projectRows = () =>
    shownProjects.map((p) => [
      p.id,
      p.code,
      p.name,
      p.client,
      p.type ?? '—',
      p.manager,
      p.department ?? '—',
      p.phase ?? '—',
      p.startDate,
      p.endDate,
      p.priority,
      p.status,
      allTasks.filter((t) => t.projectId === p.id).length,
      projectProgress(p, allTasks),
      p.budget ? `${p.currency ?? 'INR'} ${p.budget.toLocaleString('en-IN')}` : '—',
    ]);

  const downloadTasksPdf = () =>
    exportReportPdf({
      title: 'Projects & Assignments — Task Register',
      subtitle: scopeEmployeeId
        ? `Tasks assigned to ${nameOf(scopeEmployeeId)}`
        : 'All project and miscellaneous tasks',
      filters: [
        { label: 'Status', value: taskStatusFilter === 'all' ? 'All statuses' : taskStatusFilter },
        {
          label: 'Project',
          value:
            taskProjectFilter === 'all'
              ? 'All projects'
              : taskProjectFilter === 'misc'
                ? 'Miscellaneous'
                : (allProjects.find((p) => p.id === taskProjectFilter)?.name ?? taskProjectFilter),
        },
      ],
      summary: [
        { label: 'Total', value: String(taskKpi.total) },
        { label: 'In progress', value: String(taskKpi.active) },
        { label: 'Completed', value: String(taskKpi.done) },
        { label: 'Overdue', value: String(taskKpi.overdue) },
      ],
      columns: TASK_COLUMNS,
      rows: taskRows(),
    });
  const downloadProjectsPdf = () =>
    exportReportPdf({
      title: 'Projects & Assignments — Project Register',
      subtitle: scopeEmployeeId
        ? `Projects ${nameOf(scopeEmployeeId)} is part of`
        : 'All projects with owner, phase, timeline and progress',
      filters: [{ label: 'Status', value: projectStatusFilter === 'all' ? 'All statuses' : projectStatusFilter }],
      summary: [
        { label: 'Projects', value: String(projectKpi.total) },
        { label: 'Active', value: String(projectKpi.active) },
        { label: 'Completed', value: String(projectKpi.completed) },
        { label: 'Open milestones', value: String(projectKpi.milestones) },
      ],
      columns: PROJECT_COLUMNS,
      rows: projectRows(),
    });

  const tabs = [
    showProjects && { value: 'projects', label: 'Projects' },
    showTasks && { value: 'tasks', label: 'Tasks' },
    showUpdates && {
      value: 'updates',
      label: pendingUpdates.length ? `Updates (${pendingUpdates.length})` : 'Updates',
    },
  ].filter(Boolean);
  const tab = tabs.some((t) => t.value === picked) ? picked : tabs[0]?.value;
  const openTask = (id) => router.push(`${base}/task/${id}`);
  const newTask = () => {
    const locked = taskProjectFilter !== 'all' && taskProjectFilter !== 'misc';
    router.push(
      locked
        ? { pathname: '/admin/projects/new-task', params: { projectId: taskProjectFilter } }
        : '/admin/projects/new-task',
    );
  };

  return (
    <Page>
      <Header title="Projects & Assignments" />
      <Muted>
        {org
          ? 'Detailed project set-up (purpose, scope, people, commercials, milestones) with tasks created under the project — every task also appears in the Tasks module and on the assignee’s portal.'
          : 'Projects you’re part of and tasks assigned to you. Post updates for manager approval.'}
      </Muted>
      <ChipRow value={tab} onChange={setTab} options={tabs} />

      {tab === 'projects' ? (
        <>
          <Kpis
            items={[
              { icon: 'folder-outline', label: 'Total Projects', value: projectKpi.total },
              { icon: 'time-outline', label: 'Active', value: projectKpi.active, tone: 'gold' },
              { icon: 'checkmark-circle-outline', label: 'Completed', value: projectKpi.completed },
              { icon: 'flag-outline', label: 'Open milestones', value: projectKpi.milestones, tone: 'info' },
            ]}
          />
          {ws.canCreateProject ? (
            <Button title="New Project" onPress={() => router.push('/admin/projects/new')} />
          ) : null}
          <Field
            label="Search"
            value={projectQ}
            onChangeText={setProjectQ}
            placeholder="Search projects, client, manager…"
          />
          <ChipRow
            value={projectStatusFilter}
            onChange={setProjectStatusFilter}
            options={[
              { value: 'all', label: 'All statuses' },
              ...PROJECT_STATUSES.map((s) => ({ value: s, label: s })),
            ]}
          />
          <Muted>
            {shownProjects.length} of {projects.length}
          </Muted>
          {ws.canExportProjects ? (
            <Buttons>
              <Button
                key="csv"
                title="CSV"
                variant="outline"
                onPress={() => exportCsv('projects', PROJECT_COLUMNS, projectRows())}
              />
              <Button key="pdf" title="PDF" variant="outline" onPress={downloadProjectsPdf} />
            </Buttons>
          ) : null}
          {shownProjects.map((p) => {
            const pTasks = allTasks.filter((t) => t.projectId === p.id);
            const live = projectProgress(p, allTasks);
            const openMs = (p.milestones ?? []).filter((m) => !m.done);
            return (
              <ItemCard
                key={p.id}
                title={p.name}
                badge={<Badge label={p.status} tone={toneOf(projectStatusClass(p.status))} />}
                lines={[`${p.code} · ${p.client}${p.type ? ` · ${p.type}` : ''}`]}
                onPress={() => router.push(`${base}/${p.id}`)}>
                <View style={{ gap: 6, marginTop: 4 }}>
                  {p.description ? (
                    <Muted style={{ fontSize: 12 }}>
                      {p.description.length > 140 ? `${p.description.slice(0, 140)}…` : p.description}
                    </Muted>
                  ) : null}
                  <Wrap>
                    <Badge label={p.priority} tone={toneOf(projectPriorityClass(p.priority))} />
                    {p.phase ? <Badge label={p.phase} tone="muted" /> : null}
                    <Badge label={`${p.members.length} member(s)`} tone="muted" />
                    <Badge
                      label={`${pTasks.filter((t) => t.status === 'Completed').length}/${pTasks.length} tasks`}
                      tone="muted"
                    />
                    {openMs.length > 0 ? (
                      <Badge label={`${openMs[0].title} · ${openMs[0].due}`} tone="warning" />
                    ) : null}
                  </Wrap>
                  <Muted style={{ fontSize: 12 }}>
                    {p.manager} · {p.startDate} → {p.endDate}
                  </Muted>
                  <ProgressLine value={live} />
                </View>
              </ItemCard>
            );
          })}
          {shownProjects.length === 0 ? <Muted>No projects to show.</Muted> : null}
        </>
      ) : null}

      {tab === 'tasks' ? (
        <>
          <Kpis
            items={[
              { icon: 'list-outline', label: 'Total Tasks', value: taskKpi.total },
              { icon: 'time-outline', label: 'In Progress', value: taskKpi.active, tone: 'gold' },
              { icon: 'checkmark-circle-outline', label: 'Completed', value: taskKpi.done },
              {
                icon: 'alarm-outline',
                label: 'Overdue',
                value: taskKpi.overdue,
                tone: taskKpi.overdue ? 'danger' : 'info',
              },
            ]}
          />
          {ws.canCreateTask ? <Button title="New Task" onPress={newTask} /> : null}
          <Field label="Search" value={taskQ} onChangeText={setTaskQ} placeholder="Search tasks…" />
          <ChipRow
            value={taskStatusFilter}
            onChange={setTaskStatusFilter}
            options={[{ value: 'all', label: 'All statuses' }, ...TASK_STATUSES.map((s) => ({ value: s, label: s }))]}
          />
          <Select
            label="Project"
            value={taskProjectFilter}
            onChange={setTaskProjectFilter}
            options={[
              { value: 'all', label: 'All projects' },
              { value: 'misc', label: 'Miscellaneous' },
              ...projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
            ]}
          />
          <Muted>
            {filteredTasks.length} of {tasks.length}
          </Muted>
          {ws.canExportTasks ? (
            <Buttons>
              <Button
                key="csv"
                title="CSV"
                variant="outline"
                onPress={() => exportCsv('project-tasks', TASK_COLUMNS, taskRows())}
              />
              <Button key="pdf" title="PDF" variant="outline" onPress={downloadTasksPdf} />
            </Buttons>
          ) : null}
          {filteredTasks.map((t) => (
            <TaskCard
              key={t.id}
              task={t}
              project={projectLabel(t)}
              status={toneOf(taskStatusClass(t.status))}
              dueTone={toneOf(taskDueClass(t))}
              delayed={isOverdue(t)}
              badges={[{ label: `Approval: ${t.approval}`, tone: toneOf(approvalClass(t.approval)) }]}
              onPress={() => openTask(t.id)}
            />
          ))}
          {filteredTasks.length === 0 ? <Muted>No tasks match the current filters.</Muted> : null}
        </>
      ) : null}

      {tab === 'updates' ? (
        <>
          {pendingUpdates.length === 0 && tasks.every((t) => t.updates.length === 0) ? (
            <Muted>No task updates yet.</Muted>
          ) : null}
          {tasks
            .filter((t) => t.updates.length > 0)
            .map((t) => {
              const project = allProjects.find((p) => p.id === t.projectId);
              if ((ws.canApproveTask || ws.canRejectTask) && canDecideTaskUpdate(t, me.id, me.name))
                return (
                  <PendingUpdateCard
                    key={t.id}
                    task={t}
                    project={project}
                    by={me.name}
                    byId={me.id}
                    onOpen={() => openTask(t.id)}
                    canApprove={ws.canApproveTask}
                    canReject={ws.canRejectTask}
                  />
                );
              const latest = pendingUpdateOf(t) ?? t.updates[0];
              return (
                <ItemCard
                  key={t.id}
                  title={t.name}
                  badge={<Badge label={t.approval} tone={toneOf(approvalClass(t.approval))} />}
                  lines={[
                    `${t.id} · ${project ? project.name : 'Miscellaneous'}`,
                    latest ? `${latest.at} · ${latest.by}` : null,
                  ]}
                  onPress={() => openTask(t.id)}>
                  {latest ? <Body>{latest.note}</Body> : null}
                </ItemCard>
              );
            })}
        </>
      ) : null}
    </Page>
  );
}

/** An update this person may approve or reject, in place. */
function PendingUpdateCard({ task, project, by, byId, onOpen, canApprove, canReject }) {
  const c = useColors();
  const [reason, setReason] = useState('');
  const latest = pendingUpdateOf(task);
  return (
    <Card style={{ gap: 8, borderColor: c.gold }}>
      <Pressable onPress={onOpen} accessibilityRole="button" style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Strong style={{ flexShrink: 1 }}>{task.name}</Strong>
          <Badge label={task.approval} tone={toneOf(approvalClass(task.approval))} />
        </View>
        <Muted style={{ fontSize: 12 }}>
          {task.id} · {project ? project.name : 'Miscellaneous'} · {task.assignees.map(nameOf).join(', ')}
        </Muted>
      </Pressable>
      {latest ? (
        <View style={{ gap: 4 }}>
          <Muted>
            {latest.at} · {latest.by}
          </Muted>
          <Body>{latest.note}</Body>
          <Wrap>
            {latest.hours !== undefined ? <Badge label={`${latest.hours} h`} tone="muted" /> : null}
            {latest.progress !== undefined ? <Badge label={`${latest.progress}%`} tone="muted" /> : null}
            {latest.status ? <Badge label={latest.status} tone="muted" /> : null}
          </Wrap>
        </View>
      ) : null}
      <Field
        label="Rejection reason"
        value={reason}
        onChangeText={setReason}
        placeholder="Rejection reason (required to reject)"
      />
      <Buttons>
        {canApprove ? (
          <Button
            key="approve"
            title="Approve"
            onPress={() => {
              Alert.alert(
                'Projects & Assignments',
                approveTaskUpdate(task.id, by, byId) ? 'Update approved' : 'No pending update to approve',
              );
            }}
          />
        ) : null}
        {canReject ? (
          <Button
            key="reject"
            title="Reject"
            variant="outline"
            disabled={!reason.trim()}
            onPress={() => {
              if (rejectTaskUpdate(task.id, by, reason.trim(), byId)) {
                setReason('');
                Alert.alert('Projects & Assignments', 'Update rejected');
              }
            }}
          />
        ) : null}
      </Buttons>
    </Card>
  );
}
