import { useLocalSearchParams } from 'expo-router';
import { SelfAppraisalDetail } from '@/features/performance/appraisals/SelfAppraisalDetail';
import { useMyRecords } from '@/features/performance/appraisals/useMyRecords';
import { Gate, NotFound } from '@/features/performance/Gate';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';

function Detail() {
  const { id } = useLocalSearchParams();
  const a = useMyRecords().mine.find((x) => x.id === id);
  if (!a) return <NotFound title="Self-appraisal" />;
  return (
    <Page>
      <Header title={a.purpose} />
      <Muted>
        {a.id} · {a.quarter}
      </Muted>
      <SelfAppraisalDetail a={a} />
    </Page>
  );
}

export default function SelfAppraisalDetailScreen() {
  return (
    <Gate path="/emp/appraisals" module="performance" title="Self-appraisal">
      <Detail />
    </Gate>
  );
}
