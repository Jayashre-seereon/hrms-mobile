import { useLocalSearchParams } from 'expo-router';
import { useMyRecords } from '@/features/performance/appraisals/useMyRecords';
import { Gate, NotFound } from '@/features/performance/Gate';
import { PIPDetail } from '@/features/performance/reviews/PIPDetail';
import { Header, Page } from '@/ui/kit';

function Plan() {
  const { id } = useLocalSearchParams();
  const pip = useMyRecords().myPips.find((x) => x.id === id);
  if (!pip) return <NotFound title="Improvement plan" />;
  return (
    <Page>
      <Header title={`Plan ${pip.id}`} />
      <PIPDetail key={pip.id} pip={pip} mode="self" />
    </Page>
  );
}

export default function PipScreen() {
  return (
    <Gate path="/emp/appraisals" module="performance" title="Improvement plan">
      <Plan />
    </Gate>
  );
}
