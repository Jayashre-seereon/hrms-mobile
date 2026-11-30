import { useLocalSearchParams, useRouter } from 'expo-router';
import { Gate, NotFound } from '@/features/performance/Gate';
import { TrainingPlayer } from '@/features/performance/training/TrainingPlayer';
import { Header, Page } from '@/ui/kit';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { useAssignments } from '@/web/features/performance/data/training-assign';

function Training() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const me = useCurrentEmployee();
  const a = useAssignments().find((x) => x.id === id && x.empId === me.id);
  if (!a) return <NotFound title="Training" />;
  return (
    <Page>
      <Header title="Training" />
      <TrainingPlayer key={a.id} a={a} onClose={() => router.back()} />
    </Page>
  );
}

export default function TrainingScreen() {
  return (
    <Gate path="/emp/training" module="learning" title="Training">
      <Training />
    </Gate>
  );
}
