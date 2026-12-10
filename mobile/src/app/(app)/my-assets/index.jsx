import { NotAvailable } from '@/ui/NotAvailable';

/** My Assets: the server has no API for it yet, so nothing is shown. */
export default function MyAssetsScreen() {
  return <NotAvailable title="My Assets" icon="cube-outline" />;
}
