import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMyRecords } from '@/features/performance/appraisals/useMyRecords';
import { Gate, NotFound } from '@/features/performance/Gate';
import { notify, todayISO } from '@/features/performance/parts';
import { TeamReviewDetail } from '@/features/performance/reviews/TeamReviewDetail';
import { Header, Page } from '@/ui/kit';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import { updateTeamReview } from '@/web/features/organization/data/manager-data';

function Review() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { me, shared } = useMyRecords();
  const r = shared.find((x) => x.id === id);
  if (!r) return <NotFound title="Manager review" />;
  const acknowledge = (comment) => {
    updateTeamReview(r.id, { employeeAck: { on: todayISO(), comment } });
    pushAlert({
      empId: r.managerId,
      kind: 'review',
      to: '/emp/reviews',
      title: `Review acknowledged — ${me.name}`,
      body: `${r.cycle}${comment ? `: "${comment}"` : ''}`,
    });
    notify('Review acknowledged — your manager has been notified.', 'Manager review');
    router.back();
  };
  return (
    <Page>
      <Header title={`Review ${r.id}`} />
      <TeamReviewDetail r={r} mode="self" onAck={acknowledge} />
    </Page>
  );
}

export default function SharedReviewScreen() {
  return (
    <Gate path="/emp/appraisals" module="performance" title="Manager review">
      <Review />
    </Gate>
  );
}
