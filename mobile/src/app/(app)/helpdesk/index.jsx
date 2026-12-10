import { NotAvailable } from '@/ui/NotAvailable';

/** Helpdesk: the server has no API for it yet, so nothing is shown. */
export default function HelpdeskScreen() {
  return <NotAvailable title="Helpdesk" icon="help-buoy-outline" />;
}
