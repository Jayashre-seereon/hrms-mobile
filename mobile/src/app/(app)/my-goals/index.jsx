import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Gate } from '@/features/performance/Gate';
import { GoalCard } from '@/features/performance/goals/GoalCard';
import { useGoalTeam } from '@/features/performance/goals/useGoalTeam';
import { Empty, Heading } from '@/features/performance/parts';
import { Button, Muted } from '@/ui/components';
import { Badge, Header, Page } from '@/ui/kit';

function MyGoals() {
  const router = useRouter();
  const { goals, reports, teamIds, teamGoals, canAssign } = useGoalTeam();
  const pendingTeam = teamGoals.filter((g) => g.status === 'Pending Approval').length;
  const open = (g) => router.push(`/my-goals/${encodeURIComponent(g.id)}`);

  return (
    <Page>
      <Header title="My Goals" />
      <Muted>
        Your goals plus organisation-wide goals. Open a goal to update progress and metrics, tick milestones, attach
        evidence and rate yourself.
      </Muted>
      <View style={{ gap: 8 }}>
        <Button title="+ Create my goal" onPress={() => router.push('/my-goals/new?mode=self')} />
        {canAssign ? (
          <Button
            title="Assign goal to team member"
            variant="outline"
            onPress={() => router.push('/my-goals/new?mode=assign')}
          />
        ) : null}
      </View>

      {goals.map((g) => (
        <GoalCard key={g.id} g={g} onOpen={() => open(g)} />
      ))}
      {goals.length === 0 ? (
        <Empty>You have no goals yet. Create one and it will be sent to your manager for approval.</Empty>
      ) : null}

      {teamIds.size > 0 ? (
        <>
          <Heading title="My team's goals" icon="people-outline" />
          {pendingTeam > 0 ? (
            <View style={{ flexDirection: 'row' }}>
              <Badge label={`${pendingTeam} awaiting your approval`} tone="warning" />
            </View>
          ) : null}
          <Muted style={{ fontSize: 12 }}>
            {reports.length} direct report(s) · {teamGoals.length} goal(s)
          </Muted>
          {teamGoals.map((g) => (
            <GoalCard key={g.id} g={g} showOwner onOpen={() => open(g)} />
          ))}
          {teamGoals.length === 0 ? <Empty>No goals for your team yet — assign one.</Empty> : null}
        </>
      ) : null}
    </Page>
  );
}

/** My Goals (web /emp/goals). */
export default function MyGoalsScreen() {
  return (
    <Gate path="/emp/goals" module="performance" title="My Goals">
      <MyGoals />
    </Gate>
  );
}
