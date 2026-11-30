import { useLocalSearchParams } from 'expo-router';
import { Gate, NotFound } from '@/features/performance/Gate';
import { GoalDetail } from '@/features/performance/goals/GoalDetail';
import { useGoalTeam } from '@/features/performance/goals/useGoalTeam';
import { Header, Page } from '@/ui/kit';

function Goal() {
  const { id } = useLocalSearchParams();
  const { me, goals, teamIds, teamGoals } = useGoalTeam();
  // Only the goals listed on My Goals can be opened.
  const goal = [...goals, ...teamGoals].find((g) => g.id === id);
  if (!goal) return <NotFound title="Goal" />;
  return (
    <Page>
      <Header title={goal.id} />
      <GoalDetail
        key={goal.id}
        goal={goal}
        mode={teamIds.has(goal.ownerId) && goal.ownerId !== me.id ? 'manage' : 'self'}
      />
    </Page>
  );
}

export default function GoalScreen() {
  return (
    <Gate path="/emp/goals" module="performance" title="Goal">
      <Goal />
    </Gate>
  );
}
