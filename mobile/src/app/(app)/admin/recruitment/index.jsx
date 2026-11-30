import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Pipeline } from '@/features/recruitment/Pipeline';
import { StepCards } from '@/features/recruitment/StepCards';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';

/** Recruitment pipeline board (web /org/recruitment inside RecruitmentLayout). */
export default function RecruitmentScreen() {
  const page = useOrgPage('/org/recruitment', 'recruitment');
  return (
    <Gate page={page} title="Recruitment">
      <Page>
        <Header title="Recruitment" />
        <Muted>
          One flow, four steps. Create the job, review who applied, run interview stages, release the offer — the
          candidate signs and uploads documents on their link, HR verifies, welcome e-mail goes out and the employee
          record is created.
        </Muted>
        <StepCards />
        <Pipeline />
      </Page>
    </Gate>
  );
}
