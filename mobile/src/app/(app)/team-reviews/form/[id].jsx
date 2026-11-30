import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { NotFound } from '@/features/performance/Gate';
import { ReviewFormEditor } from '@/features/performance/reviews/ReviewFormEditor';
import { ReviewsGate, useReviewTeam } from '@/features/performance/reviews/reviewTeam';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useReviews } from '@/web/features/performance/data/performance-config';

function Form({ id }) {
  const { teamIds } = useReviewTeam();
  const reviews = useReviews();
  // As in the web dialog, the editor works from the record as it was when opened.
  const [review] = useState(() => reviews.find((r) => r.id === id));
  if (!review || !teamIds.has(review.empId)) return <NotFound title="Review form" />;
  return (
    <Page>
      <Header title={`${review.employee} · ${review.kind}`} />
      <Muted>{review.cycle} · manager view</Muted>
      <ReviewFormEditor review={review} who="manager" />
    </Page>
  );
}

export default function TeamReviewFormEditorScreen() {
  const { id } = useLocalSearchParams();
  return (
    <ReviewsGate title="Review form">
      <Form key={id} id={id} />
    </ReviewsGate>
  );
}
