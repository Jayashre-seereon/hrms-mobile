import { NotAvailable } from '@/ui/NotAvailable';

/** Loans & Advances: the server has no API for it yet, so nothing is shown. */
export default function LoansAndAdvancesScreen() {
  return <NotAvailable title="Loans & Advances" icon="card-outline" />;
}
