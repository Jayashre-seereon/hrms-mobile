import { useLocalSearchParams, useRouter } from 'expo-router';
import { Gate, NotFound } from '@/features/performance/Gate';
import { GoalForm } from '@/features/performance/goals/GoalForm';
import { useGoalTeam } from '@/features/performance/goals/useGoalTeam';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';

function NewGoal() {
  const router = useRouter();
  const mode = useLocalSearchParams().mode === 'assign' ? 'assign' : 'self';
  const { teamIds, isPeopleOffice, canAssign } = useGoalTeam();
  const title = mode === 'assign' ? 'Assign a goal to a team member' : 'Create my goal';
  if (mode === 'assign' && !canAssign)
    return <NotFound title="Assign goal">You have nobody to assign goals to.</NotFound>;
  return (
    <Page>
      <Header title={mode === 'assign' ? 'Assign goal' : 'Create my goal'} />
      <Muted>
        {mode === 'assign'
          ? 'Same detailed form HR uses — the goal is active immediately and the owner is notified.'
          : 'Goal, quarter and date range, metrics and evaluation parameters, milestones, links and documents. Sent to your reporting manager for approval.'}
      </Muted>
      <GoalForm
        key={title}
        mode={mode}
        restrictTo={mode === 'assign' && !isPeopleOffice ? [...teamIds] : undefined}
        onDone={() => router.back()}
      />
    </Page>
  );
}

export default function NewGoalScreen() {
  return (
    <Gate path="/emp/goals" module="performance" title="New goal">
      <NewGoal />
    </Gate>
  );
}
