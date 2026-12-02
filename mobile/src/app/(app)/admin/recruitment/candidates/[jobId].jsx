import { useLocalSearchParams } from 'expo-router';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Candidates } from '@/features/recruitment/Candidates';
import { Header } from '@/ui/kit';

/** Applicants of one job post — opened from "View applicants" on a Step 1 row (web /org/recruitment/candidates/:jobId). */
export default function RecruitmentJobApplicantsScreen() {
  const { jobId } = useLocalSearchParams();
  const id = decodeURIComponent(String(jobId ?? ''));
  const page = useOrgPage('/org/recruitment/candidates', 'recruitment');
  return (
    <Gate page={page} title="Job applicants">
      <Header title="Job applicants" />
      <Candidates key={id} lockedJobId={id} />
    </Gate>
  );
}
