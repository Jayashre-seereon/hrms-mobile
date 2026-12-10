import { NotAvailable } from '@/ui/NotAvailable';

/** My Tasks: the server has no API for it yet, so nothing is shown. */
export default function MyTasksScreen() {
  return <NotAvailable title="My Tasks" icon="checkbox-outline" />;
}
