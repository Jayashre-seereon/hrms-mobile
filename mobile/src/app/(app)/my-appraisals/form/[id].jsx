import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Gate, NotFound } from '@/features/performance/Gate';
import { ReviewFormEditor } from '@/features/performance/reviews/ReviewFormEditor';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useReviews } from '@/web/features/performance/data/performance-config';

function Form({ id }) {
  const me = useCurrentUser();
  const reviews = useReviews();
  // As in the web dialog, the editor works from the record as it was when opened.
  const [review] = useState(() => reviews.find((r) => r.id === id));
  if (!review || review.empId !== me.id) return <NotFound title="Review form" />;
  return (
    <Page>
      <Header title={`${review.employee} · ${review.kind}`} />
      <Muted>{review.cycle}</Muted>
      <ReviewFormEditor review={review} who="self" />
    </Page>
  );
}

export default function MyReviewFormScreen() {
  const { id } = useLocalSearchParams();
  return (
    <Gate path="/emp/appraisals" module="performance" title="Review form">
      <Form key={id} id={id} />
    </Gate>
  );
}
