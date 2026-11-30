import { TaskBoardRoute } from '@/features/projects/routes';

/** My Tasks (web /emp/tasks). */
export default function MyTasksPage() {
  return <TaskBoardRoute portal="emp" />;
}
