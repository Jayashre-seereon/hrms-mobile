import { NotAvailable } from '@/ui/NotAvailable';

/** My Tours: the server has no API for it yet, so nothing is shown. */
export default function MyToursScreen() {
  return <NotAvailable title="My Tours" icon="map-outline" />;
}
