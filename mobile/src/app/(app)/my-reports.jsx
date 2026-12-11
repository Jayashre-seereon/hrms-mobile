import { NotAvailable } from '@/ui/NotAvailable';

/** My Reports: the server has no API for it yet, so nothing is shown. */
export default function MyReportsScreen() {
  return <NotAvailable title="My Reports" icon="bar-chart-outline" />;
}
