import { BoardTaskRoute } from '@/features/projects/routes';

/** Task detail (web /org/tasks dialog). */
export default function TaskPage() {
  return <BoardTaskRoute portal="org" />;
}
