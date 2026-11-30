import { TaskBoardRoute } from '@/features/projects/routes';

/** Task Management (web /org/tasks). */
export default function TasksPage() {
  return <TaskBoardRoute portal="org" />;
}
