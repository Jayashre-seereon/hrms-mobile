import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Candidates } from '@/features/recruitment/Candidates';
import { Header } from '@/ui/kit';

/** Step 2 · Candidates applied, every job post (web /org/recruitment/candidates). */
export default function RecruitmentCandidatesScreen() {
  const page = useOrgPage('/org/recruitment/candidates', 'recruitment');
  return (
    <Gate page={page} title="Candidates">
      <Header title="Candidates" />
      <Candidates />
    </Gate>
  );
}
