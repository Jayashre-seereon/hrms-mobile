import { NotAvailable } from '@/ui/NotAvailable';

/** Projects & Assignments: the server has no API for it yet, so nothing is shown. */
export default function ProjectsAndAssignmentsScreen() {
  return <NotAvailable title="Projects & Assignments" icon="folder-open-outline" />;
}
