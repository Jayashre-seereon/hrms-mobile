import { useLocalSearchParams } from 'expo-router';
import { NotFound } from '@/features/performance/Gate';
import { ReviewsGate, useReviewTeam } from '@/features/performance/reviews/reviewTeam';
import { TeamReviewDetail } from '@/features/performance/reviews/TeamReviewDetail';
import { Header, Page } from '@/ui/kit';

function Review() {
  const { id } = useLocalSearchParams();
  const r = useReviewTeam().teamReviews.find((x) => x.id === id);
  if (!r) return <NotFound title="Review" />;
  return (
    <Page>
      <Header title={`Review ${r.id}`} />
      <TeamReviewDetail r={r} mode="manager" />
    </Page>
  );
}

export default function TeamReviewScreen() {
  return (
    <ReviewsGate title="Review">
      <Review />
    </ReviewsGate>
  );
}
