import { NotAvailable } from '@/ui/NotAvailable';

/** My Appraisals: the server has no API for it yet, so nothing is shown. */
export default function MyAppraisalsScreen() {
  return <NotAvailable title="My Appraisals" icon="ribbon-outline" />;
}
