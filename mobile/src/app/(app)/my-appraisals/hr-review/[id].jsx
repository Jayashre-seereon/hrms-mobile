import { useLocalSearchParams } from 'expo-router';
import { useMyRecords } from '@/features/performance/appraisals/useMyRecords';
import { Gate, NotFound } from '@/features/performance/Gate';
import { HrReviewDetail } from '@/features/performance/reviews/HrReviewDetail';
import { Header, Page } from '@/ui/kit';

function Review() {
  const { id } = useLocalSearchParams();
  const r = useMyRecords().hrShared.find((x) => x.id === id);
  if (!r) return <NotFound title="HR review" />;
  return (
    <Page>
      <Header title={`HR review ${r.id}`} />
      <HrReviewDetail r={r} mode="self" />
    </Page>
  );
}

export default function HrReviewScreen() {
  return (
    <Gate path="/emp/appraisals" module="performance" title="HR review">
      <Review />
    </Gate>
  );
}
