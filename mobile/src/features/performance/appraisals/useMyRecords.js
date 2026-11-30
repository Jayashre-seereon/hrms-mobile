import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useHrAppraisals } from '@/web/features/performance/data/appraisal-data';
import { useHrReviews } from '@/web/features/performance/data/hr-review-data';
import { usePIPs } from '@/web/features/performance/data/pip-data';
import { useSelfAppraisals } from '@/web/features/performance/data/self-appraisal';
import { useTeamReviews } from '../stores';

/** Everything on My Appraisals that belongs to the signed-in person (same filters as the web). */
export function useMyRecords() {
  const me = useCurrentUser();
  const mine = useSelfAppraisals().filter((a) => a.empId === me.id);
  const live = mine.find((a) => !['Applied', 'Rejected'].includes(a.stage));
  const shared = useTeamReviews().filter((r) => r.empId === me.id && r.status === 'Completed' && r.sharedWithEmployee);
  const hrShared = useHrReviews().filter((r) => r.empId === me.id && r.status === 'Completed' && r.sharedWithEmployee);
  const myPips = usePIPs().filter((p) => p.empId === me.id && p.status !== 'Archived');
  const hrAppraisals = useHrAppraisals().filter(
    (a) => a.empId === me.id && a.status !== 'Draft' && a.status !== 'Rejected',
  );
  // The self-appraisal that can still be edited (draft or sent back).
  const editable = live && (live.stage === 'Draft' || live.stage === 'Sent back') ? live : undefined;
  return { me, mine, live, editable, shared, hrShared, myPips, hrAppraisals };
}
