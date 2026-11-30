import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { NotFound } from '@/features/performance/Gate';
import { ReviewsGate, useReviewTeam } from '@/features/performance/reviews/reviewTeam';
import { TeamReviewForm } from '@/features/performance/reviews/TeamReviewForm';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';

/** New detailed review, or continue the unfinished one given in ?id=. */
function ReviewForm({ id }) {
  const router = useRouter();
  const { me, teamReviews, teamOptions } = useReviewTeam();
  // Held as it was when opened: saving must not swap the record under the form.
  const [existing] = useState(() => teamReviews.find((r) => r.id === id && r.status !== 'Completed'));
  if (id && !existing) return <NotFound title="Team review" />;
  return (
    <Page>
      <Header title={existing ? `Continue review ${existing.id}` : 'Team member performance review'} />
      <Muted>
        Basis → goals set vs achieved → parameter ratings → feedback, suggestions, development plan → documents.
      </Muted>
      <TeamReviewForm
        managerId={me.id}
        manager={me.name}
        existing={existing}
        teamOptions={teamOptions}
        onDone={() => router.back()}
      />
    </Page>
  );
}

export default function TeamReviewFormScreen() {
  const { id } = useLocalSearchParams();
  return (
    <ReviewsGate title="Team review">
      <ReviewForm key={id ?? 'new'} id={id} />
    </ReviewsGate>
  );
}
