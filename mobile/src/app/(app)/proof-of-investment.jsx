import { NotAvailable } from '@/ui/NotAvailable';

/** Proof of Investment: the server has no API for it yet, so nothing is shown. */
export default function ProofOfInvestmentScreen() {
  return <NotAvailable title="Proof of Investment" icon="shield-checkmark-outline" />;
}
