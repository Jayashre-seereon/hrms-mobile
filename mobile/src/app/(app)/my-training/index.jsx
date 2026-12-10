import { NotAvailable } from '@/ui/NotAvailable';

/** My Trainings: the server has no API for it yet, so nothing is shown. */
export default function MyTrainingsScreen() {
  return <NotAvailable title="My Trainings" icon="school-outline" />;
}
