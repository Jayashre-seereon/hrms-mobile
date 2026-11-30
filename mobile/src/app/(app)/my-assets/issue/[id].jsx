import { useLocalSearchParams } from 'expo-router';
import { IssueDetail } from '@/features/assets/IssueDetail';
import { Gate } from '@/features/travel/shared';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { canFinanceReviewIssue, canManagerReviewIssue, useAssetIssues } from '@/web/features/assets/data/asset-data';
import { can, useCurrentUser } from '@/web/features/auth/data/auth-session';

function Issue() {
  const { id, mode } = useLocalSearchParams();
  const me = useCurrentUser();
  const issue = useAssetIssues().find((i) => i.id === String(id));
  const manager = mode === 'manager';
  const isFinance = me.role === 'CFO' || can(me.role, 'finance.manage');
  // The holder follows their own issue; others only come here to review it.
  const allowed =
    issue &&
    (manager
      ? canManagerReviewIssue(issue, me) || (isFinance && canFinanceReviewIssue(issue, me))
      : issue.employeeId === me.id);
  return (
    <Page>
      <Header title={String(id)} />
      {allowed ? (
        <IssueDetail key={issue.id} issue={issue} mode={manager ? 'manager' : 'self'} />
      ) : (
        <Muted>Issue {String(id)} is not available to you.</Muted>
      )}
    </Page>
  );
}

/** A condition issue: the holder's tracker, or the manager / Finance review (web /emp/assets dialog). */
export default function IssueScreen() {
  return (
    <Gate webPath="/emp/assets" module="assets" title="Asset issue">
      <Issue />
    </Gate>
  );
}
