import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { AppraisalDecision, useApprovalRows } from '@/features/performance/appraisals/AppraisalApprovals';
import { NotFound } from '@/features/performance/Gate';
import { ReviewsGate, useReviewTeam } from '@/features/performance/reviews/reviewTeam';
import { Header, Page } from '@/ui/kit';

function Approval({ id }) {
  const router = useRouter();
  const { me, teamIds } = useReviewTeam();
  const { rows, mayAct } = useApprovalRows('Manager', (a) => teamIds.has(a.empId) || a.managerId === me.id);
  // Held as opened, so the record stays on screen while the decision is saved.
  const [appraisal] = useState(() => rows.find((a) => a.id === id));
  if (!appraisal || !mayAct)
    return <NotFound title="Manager review">This appraisal is not waiting for your approval.</NotFound>;
  return (
    <Page>
      <Header title={`Manager review — ${appraisal.employee}`} />
      <AppraisalDecision step="Manager" appraisal={appraisal} onDone={() => router.back()} />
    </Page>
  );
}

export default function AppraisalApprovalScreen() {
  const { id } = useLocalSearchParams();
  return (
    <ReviewsGate title="Manager review">
      <Approval key={id} id={id} />
    </ReviewsGate>
  );
}
