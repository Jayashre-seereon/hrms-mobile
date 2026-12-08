/**
 * The screens behind the /my-projects and /my-tasks routes. Each one applies the web route guard, then the same
 * "who sees this record / who may act" rule as the web dialog it replaces.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { projectStore } from '@/web/features/projects/data/project-data';
import { goBack, PROJECTS_BASE, useBoard, useWorkspace } from './logic';
import { Guard, Missing } from './parts';
import { ProjectDetailScreen } from './ProjectDetail';
import { ProjectEditScreen } from './ProjectEdit';
import { ProjectCreateScreen } from './ProjectForm';
import { ProjectsScreen } from './ProjectsScreen';
import { TaskBoardScreen } from './TaskBoardScreen';
import { TaskDetailScreen } from './TaskDetail';
import { TaskCreateScreen } from './TaskForms';

const PROJECTS_GUARD = { path: '/emp/projects', title: 'Projects & Assignments' };
const TASKS_GUARD = { path: '/emp/tasks', title: 'My Tasks' };

export function ProjectsRoute() {
  return (
    <Guard {...PROJECTS_GUARD}>
      <ProjectsScreen />
    </Guard>
  );
}

function ProjectDetail() {
  const { id } = useLocalSearchParams();
  const ws = useWorkspace();
  // Only the projects the person is part of open here.
  const project = ws.projects.find((p) => p.id === String(id));
  if (!project) return <Missing title="Project" text={`Project ${id} not found.`} />;
  return (
    <ProjectDetailScreen
      key={project.id}
      project={project}
      canManage={ws.canManageProject(project)}
      canAddTask={ws.canCreateTask}
      canDelete={ws.canDeleteProject}
      canExport={ws.canExportProjects}
    />
  );
}

export function ProjectDetailRoute() {
  return (
    <Guard {...PROJECTS_GUARD}>
      <ProjectDetail />
    </Guard>
  );
}

function NewProject() {
  const router = useRouter();
  const employee = useCurrentEmployee();
  const { canCreateProject } = useWorkspace();
  if (!canCreateProject) return <Missing title="Create project" text="Your role cannot create projects." />;
  return (
    <ProjectCreateScreen
      onDone={(id) => {
        if (!id) return goBack(router, PROJECTS_BASE);
        // Only projects the person is part of open here; otherwise back to the list.
        const visible = projectStore
          .get()
          .some((p) => p.id === id && (p.managerId === employee.id || p.members.some((m) => m.empId === employee.id)));
        return visible ? router.replace(`${PROJECTS_BASE}/${id}`) : goBack(router, PROJECTS_BASE);
      }}
    />
  );
}

export function NewProjectRoute() {
  return (
    <Guard {...PROJECTS_GUARD}>
      <NewProject />
    </Guard>
  );
}

function EditProject() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const ws = useWorkspace();
  const project = ws.projects.find((p) => p.id === String(id));
  if (!project) return <Missing title="Edit project" text={`Project ${id} not found.`} />;
  if (!ws.canManageProject(project)) return <Missing title="Edit project" text="You cannot edit this project." />;
  return <ProjectEditScreen key={project.id} project={project} onDone={() => goBack(router, PROJECTS_BASE)} />;
}

export function EditProjectRoute() {
  return (
    <Guard {...PROJECTS_GUARD}>
      <EditProject />
    </Guard>
  );
}

function NewProjectTask() {
  const { projectId } = useLocalSearchParams();
  const router = useRouter();
  const ws = useWorkspace();
  const id = projectId ? String(projectId) : null;
  if (!ws.canCreateTask) return <Missing title="Create task" text="Your role cannot create tasks here." />;
  if (id && !ws.allProjects.some((p) => p.id === id))
    return <Missing title="Create task" text={`Project ${id} not found.`} />;
  // Opened from a project (or with one filtered) the task is locked to that project.
  return <TaskCreateScreen projectId={id} lockProject={!!id} onDone={() => goBack(router, PROJECTS_BASE)} />;
}

export function NewProjectTaskRoute() {
  return (
    <Guard {...PROJECTS_GUARD}>
      <NewProjectTask />
    </Guard>
  );
}

function ProjectTask() {
  const { id } = useLocalSearchParams();
  const ws = useWorkspace();
  const task = ws.allTasks.find((t) => t.id === String(id));
  // Own tasks, and the tasks of a project the person is part of.
  const visible =
    task && (ws.tasks.some((t) => t.id === task.id) || ws.projects.some((p) => p.id === task.projectId));
  if (!visible) return <Missing title="Task" text={`Task ${id} not found.`} />;
  return <TaskDetailScreen key={task.id} task={task} mode="self" />;
}

export function ProjectTaskRoute() {
  return (
    <Guard {...PROJECTS_GUARD}>
      <ProjectTask />
    </Guard>
  );
}

export function TaskBoardRoute() {
  return (
    <Guard {...TASKS_GUARD}>
      <TaskBoardScreen />
    </Guard>
  );
}

function BoardTask() {
  const { id } = useLocalSearchParams();
  const board = useBoard();
  const task = board.tasks.find((t) => t.id === String(id));
  if (!task) return <Missing title="Task" text={`Task ${id} not found.`} />;
  return <TaskDetailScreen key={task.id} task={task} mode="self" />;
}

export function BoardTaskRoute() {
  return (
    <Guard {...TASKS_GUARD}>
      <BoardTask />
    </Guard>
  );
}
