import { NotAvailable } from '@/ui/NotAvailable';

/** YTD Reports: the server has no API for it yet, so nothing is shown. */
export default function YtdReportsScreen() {
  return <NotAvailable title="YTD Reports" icon="stats-chart-outline" />;
}
