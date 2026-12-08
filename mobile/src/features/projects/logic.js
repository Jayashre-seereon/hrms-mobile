/**
 * Logic the web keeps inside its project / task components (TaskPieces, ProjectsWorkspace, TaskBoard, CasePieces),
 * ported as it is. Data and rules still come from the copied web modules.
 */
import { Alert, Linking } from 'react-native';
import { useMemo } from 'react';
import { useScreenAccess } from '@/lib/access';
import { canOpenPath, useCurrentUser, userById } from '@/web/features/auth/data/auth-session';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import { findEmployee, useDirectory } from '@/web/features/employees/data/employee-directory';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { projectStore, useProjects, useProjectTasks } from '@/web/features/projects/data/project-data';
import { addTask, useTasks } from '@/web/features/projects/data/task-data';

export const uid = (p) => `${p}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
/** Seeded employees plus anyone hired during the session. */
export const nameOf = (id) => findEmployee(id)?.name ?? id;
/** Only web links are stored — a free-text URL must not be a javascript: / data: URI. */
export const isWebUrl = (u) => /^https?:\/\/[^\s]+$/i.test(u.trim());

/** Web lib/utils safeUrl: http(s), mailto, tel and in-app paths only. */
export function safeUrl(url) {
  const v = String(url ?? '').trim();
  if (!v) return null;
  if (/^(https?:|mailto:|tel:)/i.test(v)) return v;
  if (/^\/(?!\/)/.test(v)) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null;
  return `https://${v}`;
}

export function openLink(url) {
  const safe = safeUrl(url);
  if (!safe) return Alert.alert('Link', 'This link cannot be opened.');
  if (safe.startsWith('/')) return Alert.alert('Link', `${safe} opens inside the web app.`);
  Linking.openURL(safe).catch(() => Alert.alert('Link', `Could not open ${safe}`));
}

/** Badge tone for one of the web's tone class strings (projectStatusClass, statusToneClass, goalTone, ...). */
export const toneOf = (cls = '') =>
  cls.includes('destructive')
    ? 'danger'
    : cls.includes('gold') || cls.includes('oklch')
      ? 'warning'
      : cls.includes('primary')
        ? 'primary'
        : 'muted';

/** Back to the screen that opened this one; a screen opened by a link goes to its list instead. */
export const goBack = (router, fallback) => (router.canGoBack() ? router.back() : router.replace(fallback));
/** Where the project screens live (web /emp/projects). */
export const PROJECTS_BASE = '/my-projects';
/** Create project / create task / edit project: the web opens them as dialogs. */
export const NEW_PROJECT_HREF = `${PROJECTS_BASE}/new`;
export const newProjectTaskHref = (projectId) =>
  projectId ? { pathname: `${PROJECTS_BASE}/new-task`, params: { projectId } } : `${PROJECTS_BASE}/new-task`;
export const editProjectHref = (id) => `${PROJECTS_BASE}/edit/${id}`;

/** Employees of the working scope (company / branch) — never another company's people (web CasePieces). */
export function useScopedEmployees() {
  const dir = useDirectory();
  const inScope = useScopeMatch();
  return useMemo(() => dir.filter((e) => inScope(e.orgId, null, e.branch)), [dir, inScope]);
}

/* ---------------- Who sees what ---------------- */
/** Role permission screens of Projects & Assignments and Tasks (web RBAC_MODULES "workplace"). */
export const PROJECTS_SCREEN = 'workplace.projects.projects';
export const TASKS_SCREEN = 'workplace.work.tasks';

/**
 * The Projects & Assignments workspace (web MyProjectsView): the projects the person is part of and the tasks
 * assigned to them. Like the web ProjectsWorkspace every control follows its own action: the Projects tab needs View
 * on the projects screen, Tasks / Updates need View on the tasks screen, exports need Export; Create / Edit / Delete on
 * projects and Create / Approve / Reject on tasks show when the role grants them. Task details stay in "self" mode.
 */
export function useWorkspace() {
  const me = useCurrentUser();
  const employee = useCurrentEmployee();
  const allProjects = useProjects();
  const allTasks = useProjectTasks();
  const scopeEmployeeId = employee.id;
  const projectAccess = useScreenAccess(PROJECTS_SCREEN);
  const taskAccess = useScreenAccess(TASKS_SCREEN);
  const canEditProject = projectAccess.can('Edit');
  const projects = allProjects.filter(
    (p) => p.members.some((m) => m.empId === scopeEmployeeId) || p.managerId === scopeEmployeeId,
  );
  const tasks = allTasks.filter((t) => t.assignees.includes(scopeEmployeeId));
  return {
    me,
    allProjects,
    allTasks,
    projects,
    tasks,
    scopeEmployeeId,
    canViewProjects: projectAccess.can('View'),
    canViewTasks: taskAccess.can('View'),
    canCreateProject: projectAccess.can('Create'),
    canDeleteProject: projectAccess.can('Delete'),
    canExportProjects: projectAccess.can('Export'),
    canCreateTask: taskAccess.can('Create'),
    canApproveTask: taskAccess.can('Approve'),
    canRejectTask: taskAccess.can('Reject'),
    canExportTasks: taskAccess.can('Export'),
    // A line manager runs only the projects they manage — being a member does not let them edit or delete it.
    canManageProject: (p) => canEditProject && !!p && (me.role !== 'Manager' || p.managerId === me.id),
  };
}

/** The task register (web MyTasksView): the tasks assigned to the person. Exports need Export on the tasks screen. */
export function useBoard() {
  const employee = useCurrentEmployee();
  const scopeEmployeeId = employee.id;
  const tasks = useTasks().filter((t) => t.assignees.includes(scopeEmployeeId));
  const taskAccess = useScreenAccess(TASKS_SCREEN);
  return { tasks, scopeEmployeeId, canExport: taskAccess.can('Export') };
}

/* ---------------- Task drafts ---------------- */
/** Everything the task form captures — also used for the inline tasks inside the project form. */
export const blankTaskDraft = (projectId = null) => ({
  name: '',
  description: '',
  details: '',
  purpose: 'Client deliverable',
  category: 'Development',
  projectId,
  assignees: [],
  teamTask: false,
  teamName: '',
  concernedManagerId: '',
  concernedPersonId: '',
  client: '',
  priority: 'Medium',
  estimatedHours: '8',
  startDate: '',
  endDate: '',
  dueDate: '',
  deadline: '',
  deliverables: '',
  acceptanceCriteria: '',
  checklist: [],
  links: [],
  attachments: [],
  tags: '',
  billable: true,
});

/** Field-level problems of a task draft (empty object = valid). */
export function taskDraftErrors(d) {
  const e = {};
  const name = d.name.trim();
  if (!name) e.name = 'Task name is required';
  else if (name.length < 3) e.name = 'Task name must be at least 3 characters';
  else if (name.length > 120) e.name = 'Task name must be 120 characters or fewer';
  if (d.description.length > 300) e.description = 'Keep the short description under 300 characters';
  if (d.details.length > 3000) e.details = 'Details must be 3000 characters or fewer';
  if (d.assignees.length === 0) e.assignees = 'Select at least one assignee';
  if (d.teamTask && !d.teamName.trim()) e.teamName = 'Enter the team / squad name';
  if (!d.startDate) e.startDate = 'Start date is required';
  if (!d.dueDate) e.dueDate = 'Due date is required';
  else if (d.startDate && d.dueDate < d.startDate) e.dueDate = 'Due date cannot be before the start date';
  if (d.endDate && d.startDate && d.endDate < d.startDate) e.endDate = 'End date cannot be before the start date';
  const hrs = Number(d.estimatedHours);
  if (d.estimatedHours !== '' && (!Number.isFinite(hrs) || hrs < 0 || hrs > 10000))
    e.estimatedHours = 'Enter hours between 0 and 10000';
  return e;
}
export const taskDraftValid = (d) => Object.keys(taskDraftErrors(d)).length === 0;

export function draftToInput(d, by) {
  return {
    name: d.name.trim(),
    description: d.description.trim(),
    details: d.details.trim() || undefined,
    purpose: d.purpose,
    category: d.category,
    projectId: d.projectId,
    assignees: d.assignees,
    teamTask: d.teamTask,
    teamName: d.teamTask ? d.teamName.trim() || undefined : undefined,
    concernedManagerId: d.concernedManagerId || undefined,
    concernedManager: d.concernedManagerId ? nameOf(d.concernedManagerId) : undefined,
    concernedPersonId: d.concernedPersonId || undefined,
    concernedPerson: d.concernedPersonId ? nameOf(d.concernedPersonId) : undefined,
    client: d.client.trim() || undefined,
    priority: d.priority,
    estimatedHours: Number(d.estimatedHours) || 0,
    startDate: d.startDate,
    endDate: d.endDate || d.dueDate,
    dueDate: d.dueDate,
    deadline: d.deadline || `${d.dueDate}T18:00`,
    deliverables: d.deliverables.trim() || undefined,
    acceptanceCriteria: d.acceptanceCriteria.trim() || undefined,
    checklist: d.checklist.filter((c) => c.title.trim()),
    links: d.links,
    attachments: d.attachments,
    attachment: d.attachments[0],
    tags: d.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    billable: d.billable,
    createdBy: by.name,
    createdById: by.id,
  };
}

/** Task screen a person can actually open (web paths, as stored in alerts). */
export const taskLinkFor = (empId, projectId) => {
  const role = userById(empId)?.role ?? 'Employee';
  if (projectId && canOpenPath(role, '/org/projects')) return '/org/projects';
  return canOpenPath(role, '/org/tasks') ? '/org/tasks' : '/emp/tasks';
};

/** Create the task in the store and notify assignees + concerned persons. */
export function createTaskFromDraft(d, by) {
  const id = addTask(draftToInput(d, by));
  const proj = d.projectId ? projectStore.get().find((p) => p.id === d.projectId) : undefined;
  d.assignees.forEach((empId) =>
    pushAlert({
      empId,
      kind: 'general',
      to: '/emp/tasks',
      title: `New task assigned — ${d.name.trim()}`,
      body: `${proj ? `${proj.name} · ` : ''}due ${d.dueDate}${d.deadline ? ` ${d.deadline.slice(11)}` : ''} · ${d.priority} priority · assigned by ${by.name}.`,
    }),
  );
  [d.concernedManagerId, d.concernedPersonId]
    .filter((x) => x && x !== by.id && !d.assignees.includes(x))
    .forEach((empId) =>
      pushAlert({
        empId,
        kind: 'general',
        to: taskLinkFor(empId, d.projectId),
        title: `You are concerned on task ${id}`,
        body: `${d.name.trim()} · ${d.assignees.map(nameOf).join(', ')} · due ${d.dueDate}.`,
      }),
    );
  return id;
}
