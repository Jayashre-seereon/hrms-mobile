import { BoardTaskRoute } from '@/features/projects/routes';

/** Task detail (web /emp/tasks dialog). */
export default function MyTaskPage() {
  return <BoardTaskRoute portal="emp" />;
}
