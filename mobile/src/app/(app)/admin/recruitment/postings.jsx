import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Postings } from '@/features/recruitment/Postings';
import { Header } from '@/ui/kit';

/** Step 1 · Job posts (web /org/recruitment/postings). */
export default function RecruitmentPostingsScreen() {
  const page = useOrgPage('/org/recruitment/postings', 'recruitment');
  return (
    <Gate page={page} title="Job posts">
      <Header title="Job posts" />
      <Postings />
    </Gate>
  );
}
