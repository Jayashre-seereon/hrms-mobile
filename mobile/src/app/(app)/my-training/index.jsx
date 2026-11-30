import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Gate } from '@/features/performance/Gate';
import { AssignedTab, CalendarTab, ResourcesTab } from '@/features/performance/training/TrainingTabs';
import { Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Header, Page } from '@/ui/kit';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { useAssignments } from '@/web/features/performance/data/training-assign';
import { useTabEnabled } from '@/web/lib/feature-gate';

const PATH = '/emp/training';

function MyTraining() {
  const router = useRouter();
  const me = useCurrentEmployee();
  const mine = useAssignments().filter((a) => a.empId === me.id);
  const [picked, setTab] = useState('assigned');
  // A tab the organisation has switched off is hidden, as in the web.
  const assigned = useTabEnabled(PATH, 'assigned');
  const calendar = useTabEnabled(PATH, 'calendar');
  const resources = useTabEnabled(PATH, 'resources');
  const tabs = [
    assigned && { value: 'assigned', label: 'Assigned to me' },
    calendar && { value: 'calendar', label: 'Training Calendar' },
    resources && { value: 'resources', label: 'Getting Started' },
  ].filter(Boolean);
  const tab = tabs.some((t) => t.value === picked) ? picked : tabs[0]?.value;

  return (
    <Page>
      <Header title="My Trainings" />
      <Muted>
        Your assigned learning, the wider training calendar for {me.branch}, and product resources to get started.
      </Muted>
      <ChipRow value={tab} onChange={setTab} options={tabs} />
      {tab === 'assigned' ? (
        <AssignedTab assignments={mine} onOpen={(a) => router.push(`/my-training/${encodeURIComponent(a.id)}`)} />
      ) : null}
      {tab === 'calendar' ? <CalendarTab /> : null}
      {tab === 'resources' ? <ResourcesTab /> : null}
    </Page>
  );
}

/** My Trainings (web /emp/training). */
export default function MyTrainingScreen() {
  return (
    <Gate path={PATH} module="learning" title="My Trainings">
      <MyTraining />
    </Gate>
  );
}
