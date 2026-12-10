import { NotAvailable } from '@/ui/NotAvailable';

/** My Team: the server has no API for it yet, so nothing is shown. */
export default function MyTeamScreen() {
  return <NotAvailable title="My Team" icon="people-outline" />;
}
