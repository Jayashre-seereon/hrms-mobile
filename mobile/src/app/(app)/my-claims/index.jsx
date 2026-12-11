import { NotAvailable } from '@/ui/NotAvailable';

/** Claims & Insurance: the server has no API for it yet, so nothing is shown. */
export default function ClaimsAndInsuranceScreen() {
  return <NotAvailable title="Claims & Insurance" icon="receipt-outline" />;
}
