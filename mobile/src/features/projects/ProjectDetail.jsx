/** Project detail (web ProjectPieces → ProjectDetail): overview, tasks, team, milestones and commercials. */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import { findEmployee, useDirectory } from '@/web/features/employees/data/employee-directory';
import {
  addProjectMember,
  deleteProject,
  projectPriorityClass,
  projectProgress,
  projectStatusClass,
  removeProjectMember,
  toggleProjectMilestone,
  updateProject,
} from '@/web/features/projects/data/project-data';
import { priorityClass, statusToneClass, todayIso, useTasks } from '@/web/features/projects/data/task-data';
import { useTabEnabled } from '@/web/lib/feature-gate';
import { exportReportPdf } from '@/web/lib/export-utils';
import { inr } from '@/web/lib/store';
import { goBack, nameOf, toneOf } from './logic';
import {
  Buttons,
  Check,
  Facts,
  Heading,
  KV,
  LinkChips,
  ProgressLine,
  SearchSelect,
  Strong,
  TextButton,
  Wrap,
} from './parts';
import { MilestoneAdder } from './ProjectForm';

function projectPdf(project, tasks, live, done, hours) {
  exportReportPdf({
    title: `Project ${project.code} — ${project.name}`,
    subtitle: `${project.client} · ${project.status} · ${project.priority} · ${project.startDate} → ${project.endDate}`,
    summary: [
      { label: 'Progress', value: `${live}%` },
      { label: 'Tasks', value: `${done}/${tasks.length} done` },
      { label: 'Effort', value: `${hours.log}/${hours.est} h` },
      {
        label: 'Budget',
        value: project.budget ? `${project.currency ?? 'INR'} ${project.budget.toLocaleString('en-IN')}` : '—',
      },
    ],
    columns: ['Task', 'Name', 'Assignees', 'Priority', 'Due', 'Est. delivery', 'Progress', 'Status'],
    rows: tasks.map((t) => [
      t.id,
      t.name,
      t.assignees.map(nameOf).join(', '),
      t.priority,
      t.dueDate,
      t.deadline.replace('T', ' '),
      `${t.progress}%`,
      t.status,
    ]),
  });
}

/**
 * `canManage` = may edit this project (Edit, and a line manager only their own); `canAddTask` = Create on tasks;
 * `canDelete` = Delete on projects; `canExport` = Export on projects (web ProjectDetail props).
 */
export function ProjectDetailScreen({ portal, project, canManage, canAddTask = false, canDelete = false, canExport }) {
  const org = portal !== 'emp';
  const path = org ? '/org/projects' : '/emp/projects';
  const base = org ? '/admin/projects' : '/my-projects';
  const router = useRouter();
  const tasks = useTasks().filter((t) => t.projectId === project.id);
  const directory = useDirectory();
  const [picked, setTab] = useState('overview');
  const [memberId, setMemberId] = useState('');
  const [memberRole, setMemberRole] = useState('');
  const overviewOn = useTabEnabled(path, 'overview');
  const tasksOn = useTabEnabled(path, 'tasks');
  const teamOn = useTabEnabled(path, 'team');
  const milestonesOn = useTabEnabled(path, 'milestones');
  const commercialsOn = useTabEnabled(path, 'commercials');

  const live = projectProgress(project, tasks);
  const done = tasks.filter((t) => t.status === 'Completed').length;
  const overdue = tasks.filter((t) => t.status !== 'Completed' && t.dueDate < todayIso()).length;
  const hours = tasks.reduce((a, t) => ({ est: a.est + t.estimatedHours, log: a.log + t.loggedHours }), {
    est: 0,
    log: 0,
  });
  const tabs = [
    overviewOn && { value: 'overview', label: 'Overview' },
    tasksOn && { value: 'tasks', label: `Tasks (${tasks.length})` },
    teamOn && { value: 'team', label: `Team (${project.members.length})` },
    milestonesOn && { value: 'milestones', label: 'Milestones' },
    commercialsOn && { value: 'commercials', label: 'Commercials' },
  ].filter(Boolean);
  const tab = tabs.some((t) => t.value === picked) ? picked : tabs[0]?.value;
  const effort = (billable) =>
    `${tasks.filter((t) => (t.billable !== false) === billable).reduce((s, t) => s + t.loggedHours, 0)} h`;

  const remove = () =>
    Alert.alert('Delete project', `Delete ${project.code} — ${project.name}? Its tasks stay as miscellaneous tasks.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          goBack(router, base);
          deleteProject(project.id);
          Alert.alert('Projects & Assignments', 'Project deleted — its tasks are now miscellaneous');
        },
      },
    ]);

  return (
    <Page>
      <Header title={project.code} />
      <Card style={{ gap: 8 }}>
        <Heading style={{ fontSize: 17 }}>{project.name}</Heading>
        <Muted style={{ fontSize: 12 }}>
          {project.id} · {project.code} · {project.client}
          {project.type ? ` · ${project.type}` : ''}
        </Muted>
        <Wrap>
          <Badge label={project.status} tone={toneOf(projectStatusClass(project.status))} />
          <Badge label={project.priority} tone={toneOf(projectPriorityClass(project.priority))} />
          {project.phase ? <Badge label={`Phase: ${project.phase}`} tone="muted" /> : null}
          {project.billingType ? <Badge label={project.billingType} tone="muted" /> : null}
          {(project.tags ?? []).map((t) => (
            <Badge key={t} label={`#${t}`} tone="muted" />
          ))}
        </Wrap>
        {project.description ? <Muted>{project.description}</Muted> : null}
      </Card>
      <Buttons>
        {canAddTask ? (
          <Button
            key="task"
            title="Add task"
            onPress={() => router.push({ pathname: '/admin/projects/new-task', params: { projectId: project.id } })}
          />
        ) : null}
        {canManage ? (
          <Button
            key="edit"
            title="Edit"
            variant="outline"
            onPress={() => router.push(`/admin/projects/${project.id}/edit`)}
          />
        ) : null}
        {canExport ? (
          <Button
            key="pdf"
            title="PDF"
            variant="outline"
            onPress={() => projectPdf(project, tasks, live, done, hours)}
          />
        ) : null}
      </Buttons>
      <Facts
        items={[
          ['Progress', `${live}%`],
          ['Tasks', `${done} / ${tasks.length} done${overdue ? ` · ${overdue} overdue` : ''}`],
          ['Effort', `${hours.log} / ${hours.est} h`],
          ['Timeline', `${project.startDate} → ${project.endDate}`],
        ]}
      />
      <ProgressLine value={live} />
      <ChipRow value={tab} onChange={setTab} options={tabs} />

      {tab === 'overview' ? (
        <>
          <Card>
            <KV
              items={[
                ['Purpose', project.purpose ?? '—'],
                ['Objectives', project.objectives ?? '—'],
                ['Scope', project.scope ?? '—'],
                ['Deliverables', project.deliverables ?? '—'],
                ['Risks & assumptions', project.risks ?? '—'],
              ]}
            />
          </Card>
          <Card>
            <KV
              items={[
                ['Manager', project.manager],
                ['Sponsor', project.sponsor ?? '—'],
                ['Department', project.department ?? '—'],
                ['Branch', project.branch ?? '—'],
                [
                  'Client contact',
                  project.clientContact
                    ? `${project.clientContact}${project.clientEmail ? ` · ${project.clientEmail}` : ''}`
                    : '—',
                ],
                ['Created', project.createdOn ? `${project.createdOn} by ${project.createdBy ?? '—'}` : '—'],
              ]}
            />
          </Card>
          <LinkChips links={project.links ?? []} files={project.attachments ?? []} />
          {project.history?.length ? (
            <Card style={{ gap: 4 }}>
              <Heading>History</Heading>
              {project.history.map((h, i) => (
                <Muted key={i} style={{ fontSize: 12 }}>
                  {h.at} · {h.by} · {h.action}
                </Muted>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      {tab === 'tasks' ? (
        <>
          {tasks.length === 0 ? (
            <Muted>No tasks yet.{canManage ? ' Use “Add task” to create one under this project.' : ''}</Muted>
          ) : null}
          {tasks.map((t) => (
            <ItemCard
              key={t.id}
              title={t.name}
              badge={<Badge label={t.status} tone={toneOf(statusToneClass(t))} />}
              lines={[
                t.id,
                `${t.assignees.map(nameOf).join(', ')} · due ${t.dueDate}${t.teamTask ? ' · team task' : ''}`,
              ]}
              onPress={() => router.push(`${base}/task/${t.id}`)}>
              <View style={{ gap: 6, marginTop: 4 }}>
                <ProgressLine value={t.progress} />
                <Wrap>
                  <Badge label={t.priority} tone={toneOf(priorityClass(t.priority))} />
                </Wrap>
              </View>
            </ItemCard>
          ))}
        </>
      ) : null}

      {tab === 'team' ? (
        <>
          {project.members.map((m) => (
            <Card key={m.empId} style={{ gap: 4, padding: 12 }}>
              <Strong>{m.name}</Strong>
              <Muted style={{ fontSize: 12 }}>
                {m.role} · {tasks.filter((t) => t.assignees.includes(m.empId)).length} task(s)
              </Muted>
              {canManage && m.empId !== project.managerId ? (
                <TextButton
                  danger
                  icon="person-remove-outline"
                  label="Remove"
                  onPress={() => {
                    removeProjectMember(project.id, m.empId);
                    Alert.alert('Projects & Assignments', 'Member removed');
                  }}
                />
              ) : null}
            </Card>
          ))}
          {canManage ? (
            <Card style={{ gap: 12 }}>
              <SearchSelect
                label="Add member"
                value={memberId}
                onChange={setMemberId}
                options={directory
                  .filter((e) => !project.members.some((m) => m.empId === e.id))
                  .map((e) => ({ value: e.id, label: `${e.name} · ${e.role}` }))}
              />
              <Field label="Role" value={memberRole} onChangeText={setMemberRole} placeholder="e.g. QA Engineer" />
              <Button
                title="Add"
                disabled={!memberId}
                onPress={() => {
                  const e = findEmployee(memberId);
                  if (!e) return;
                  addProjectMember(project.id, { empId: e.id, name: e.name, role: memberRole.trim() || e.role });
                  pushAlert({
                    empId: e.id,
                    kind: 'general',
                    to: '/emp/projects',
                    title: `Added to project ${project.code}`,
                    body: `${project.name} · role: ${memberRole.trim() || e.role}.`,
                  });
                  setMemberId('');
                  setMemberRole('');
                  Alert.alert('Projects & Assignments', 'Member added');
                }}
              />
            </Card>
          ) : null}
        </>
      ) : null}

      {tab === 'milestones' ? (
        <>
          {(project.milestones ?? []).length === 0 ? <Muted>No milestones recorded.</Muted> : null}
          {(project.milestones ?? []).map((m) => (
            <Card key={m.id} style={{ padding: 12 }}>
              <Check
                checked={m.done}
                strike
                disabled={!canManage}
                onChange={() => toggleProjectMilestone(project.id, m.id)}
                label={m.title}
                hint={m.due}
                hintDanger={!m.done && m.due < todayIso()}
              />
            </Card>
          ))}
          {canManage ? (
            <Card>
              <MilestoneAdder
                placeholder="e.g. Go-live"
                onAdd={(m) => {
                  updateProject(project.id, { milestones: [...(project.milestones ?? []), m] });
                  Alert.alert('Projects & Assignments', 'Milestone added');
                }}
              />
            </Card>
          ) : null}
        </>
      ) : null}

      {tab === 'commercials' ? (
        <Card>
          <KV
            items={[
              ['Billing type', project.billingType ?? '—'],
              [
                'Budget / contract value',
                project.budget
                  ? project.currency && project.currency !== 'INR'
                    ? `${project.currency} ${project.budget.toLocaleString('en-IN')}`
                    : inr(project.budget)
                  : '—',
              ],
              ['Cost centre', project.costCentre ?? '—'],
              ['PO / contract', project.poNumber ?? '—'],
              ['Billable effort logged', effort(true)],
              ['Non-billable effort', effort(false)],
            ]}
          />
        </Card>
      ) : null}

      {canManage && canDelete ? <Button title="Delete project" variant="danger" onPress={remove} /> : null}
    </Page>
  );
}
