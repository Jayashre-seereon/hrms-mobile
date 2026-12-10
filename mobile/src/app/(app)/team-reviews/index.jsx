import { NotAvailable } from '@/ui/NotAvailable';

/** Team Reviews: the server has no API for it yet, so nothing is shown. */
export default function TeamReviewsScreen() {
  return <NotAvailable title="Team Reviews" icon="people-outline" />;
}
