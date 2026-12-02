import { useRouter } from 'expo-router';
import { useState } from 'react';
import { SelfAppraisalForm } from '@/features/performance/appraisals/SelfAppraisalForm';
import { useMyRecords } from '@/features/performance/appraisals/useMyRecords';
import { Gate, NotFound } from '@/features/performance/Gate';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';

/** New self-appraisal, or the draft / sent-back one when there is one (the web's single button). */
function Form() {
  const router = useRouter();
  const { live, editable } = useMyRecords();
  // Held as opened, so submitting does not change the form while it closes.
  const [opened] = useState(() => ({ existing: editable, blocked: Boolean(live) && !editable }));
  if (opened.blocked) return <NotFound title="Self-appraisal">You already have a self-appraisal in progress.</NotFound>;
  return (
    <Page>
      <Header title="Self-appraisal" />
      <Muted>Purpose → supported goals → quarter & timeline → ratings → value proposition → submit for approval.</Muted>
      <SelfAppraisalForm existing={opened.existing} onDone={() => router.back()} />
    </Page>
  );
}

export default function SelfAppraisalScreen() {
  return (
    <Gate path="/emp/appraisals" module="performance" title="Self-appraisal">
      <Form />
    </Gate>
  );
}
