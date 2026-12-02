/**
 * The screens behind the /admin/projects, /admin/tasks, /my-projects and /my-tasks routes. Each one applies the web
 * route guard, then the same "who sees this record / who may act" rule as the web dialog it replaces.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { goBack, useBoard, useWorkspace } from './logic';
import { Guard, Missing } from './parts';
import { ProjectDetailScreen } from './ProjectDetail';
import { ProjectEditScreen } from './ProjectEdit';
import { ProjectCreateScreen } from './ProjectForm';
import { ProjectsScreen } from './ProjectsScreen';
import { TaskBoardScreen } from './TaskBoardScreen';
import { TaskDetailScreen } from './TaskDetail';
import { TaskCreateScreen, TaskEditScreen } from './TaskForms';

const PROJECTS = 'Projects & Assignments';
const projectsGuard = (portal) => ({
  path: portal === 'emp' ? '/emp/projects' : '/org/projects',
  title: PROJECTS,
});
const tasksGuard = (portal) => ({
  path: portal === 'emp' ? '/emp/tasks' : '/org/tasks',
  title: portal === 'emp' ? 'My Tasks' : 'Task Management',
});

export function ProjectsRoute({ portal }) {
  return (
    <Guard {...projectsGuard(portal)}>
      <ProjectsScreen portal={portal} />
    </Guard>
  );
}

function ProjectDetail({ portal }) {
  const { id } = useLocalSearchParams();
  const ws = useWorkspace(portal);
  // The employee portal only opens projects the person is part of.
  const project = (portal === 'emp' ? ws.projects : ws.allProjects).find((p) => p.id === String(id));
  if (!project) return <Missing title="Project" text={`Project ${id} not found.`} />;
  return (
    <ProjectDetailScreen
      key={project.id}
      portal={portal}
      project={project}
      canManage={ws.canManageProject(project)}
      canAddTask={ws.canCreateTask}
      canDelete={ws.canDeleteProject}
      canExport={ws.canExportProjects}
    />
  );
}

export function ProjectDetailRoute({ portal }) {
  return (
    <Guard {...projectsGuard(portal)}>
      <ProjectDetail portal={portal} />
    </Guard>
  );
}

function NewProject() {
  const router = useRouter();
  const { canCreateProject } = useWorkspace('org');
  if (!canCreateProject) return <Missing title="Create project" text="Your role cannot create projects." />;
  return (
    <ProjectCreateScreen
      onDone={(id) => (id ? router.replace(`/admin/projects/${id}`) : goBack(router, '/admin/projects'))}
    />
  );
}

export function NewProjectRoute() {
  return (
    <Guard {...projectsGuard('org')}>
      <NewProject />
    </Guard>
  );
}

function EditProject() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const ws = useWorkspace('org');
  const project = ws.allProjects.find((p) => p.id === String(id));
  if (!project) return <Missing title="Edit project" text={`Project ${id} not found.`} />;
  if (!ws.canManageProject(project)) return <Missing title="Edit project" text="You cannot edit this project." />;
  return <ProjectEditScreen key={project.id} project={project} onDone={() => goBack(router, '/admin/projects')} />;
}

export function EditProjectRoute() {
  return (
    <Guard {...projectsGuard('org')}>
      <EditProject />
    </Guard>
  );
}

function NewProjectTask() {
  const { projectId } = useLocalSearchParams();
  const router = useRouter();
  const ws = useWorkspace('org');
  const id = projectId ? String(projectId) : null;
  if (!ws.canCreateTask) return <Missing title="Create task" text="Your role cannot create tasks here." />;
  if (id && !ws.allProjects.some((p) => p.id === id))
    return <Missing title="Create task" text={`Project ${id} not found.`} />;
  // Opened from a project (or with one filtered) the task is locked to that project.
  return (
    <TaskCreateScreen
      projectId={id}
      lockProject={!!id}
      restrictAssignees={ws.assignable}
      onDone={() => goBack(router, '/admin/projects')}
    />
  );
}

export function NewProjectTaskRoute() {
  return (
    <Guard {...projectsGuard('org')}>
      <NewProjectTask />
    </Guard>
  );
}

function ProjectTask({ portal }) {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const ws = useWorkspace(portal);
  let task = ws.allTasks.find((t) => t.id === String(id));
  // In the employee portal: own tasks, and the tasks of a project the person is part of.
  if (
    task &&
    portal === 'emp' &&
    !ws.tasks.some((t) => t.id === task.id) &&
    !ws.projects.some((p) => p.id === task.projectId)
  )
    task = undefined;
  if (!task) return <Missing title="Task" text={`Task ${id} not found.`} />;
  return (
    <TaskDetailScreen
      key={task.id}
      task={task}
      mode={ws.scopeEmployeeId || !ws.canEditTask ? 'self' : 'manage'}
      onEdit={
        ws.canEditTask && !ws.scopeEmployeeId ? () => router.push(`/admin/projects/task/${task.id}/edit`) : undefined
      }
    />
  );
}

export function ProjectTaskRoute({ portal }) {
  return (
    <Guard {...projectsGuard(portal)}>
      <ProjectTask portal={portal} />
    </Guard>
  );
}

function EditProjectTask() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const ws = useWorkspace('org');
  const task = ws.allTasks.find((t) => t.id === String(id));
  if (!task) return <Missing title="Edit task" text={`Task ${id} not found.`} />;
  if (!ws.canEditTask) return <Missing title="Edit task" text="You cannot edit this task." />;
  return <TaskEditScreen key={task.id} task={task} onDone={() => goBack(router, '/admin/projects')} />;
}

export function EditProjectTaskRoute() {
  return (
    <Guard {...projectsGuard('org')}>
      <EditProjectTask />
    </Guard>
  );
}

export function TaskBoardRoute({ portal }) {
  return (
    <Guard {...tasksGuard(portal)}>
      <TaskBoardScreen portal={portal} />
    </Guard>
  );
}

function NewTask() {
  const router = useRouter();
  const board = useBoard('org');
  if (!board.canCreate) return <Missing title="Create task" text="Your role cannot create tasks." />;
  return <TaskCreateScreen restrictAssignees={board.restrictAssignees} onDone={() => goBack(router, '/admin/tasks')} />;
}

export function NewTaskRoute() {
  return (
    <Guard {...tasksGuard('org')}>
      <NewTask />
    </Guard>
  );
}

function BoardTask({ portal }) {
  const { id } = useLocalSearchParams();
  const board = useBoard(portal);
  const task = board.tasks.find((t) => t.id === String(id));
  if (!task) return <Missing title="Task" text={`Task ${id} not found.`} />;
  // Web TaskBoard: the detail opens in manage mode only with Edit on the tasks screen.
  return (
    <TaskDetailScreen key={task.id} task={task} mode={board.scopeEmployeeId || !board.canEdit ? 'self' : 'manage'} />
  );
}

export function BoardTaskRoute({ portal }) {
  return (
    <Guard {...tasksGuard(portal)}>
      <BoardTask portal={portal} />
    </Guard>
  );
}
