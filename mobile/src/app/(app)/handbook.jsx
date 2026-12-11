import { NotAvailable } from '@/ui/NotAvailable';

/** Employee Handbook: the server has no API for it yet, so nothing is shown. */
export default function EmployeeHandbookScreen() {
  return <NotAvailable title="Employee Handbook" icon="book-outline" />;
}
