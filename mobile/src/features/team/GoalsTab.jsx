import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { toneOf } from '@/features/projects/logic';
import { Heading, ProgressLine } from '@/features/projects/parts';
import { Button, Card, Muted } from '@/ui/components';
import { Badge, ItemCard } from '@/ui/kit';
import { goalTone } from '@/web/features/performance/data/goals-data';

export function GoalsTab({ t }) {
  const router = useRouter();
  const { teamGoals, activeManager } = t;
  return (
    <>
      <Card style={{ gap: 10 }}>
        <Heading>Goals for your team</Heading>
        <Muted style={{ fontSize: 12 }}>
          Assign goals with metrics, evaluation parameters, quarter and date range; approve goals your people raise
          themselves. Tap a goal for the full detail.
        </Muted>
        <Button
          title="Assign goal"
          onPress={() => router.push({ pathname: '/team/new-goal', params: { manager: activeManager } })}
        />
      </Card>

      {teamGoals.map((g) => (
        <ItemCard
          key={g.id}
          title={g.title}
          badge={<Badge label={g.status} tone={toneOf(goalTone(g.status))} />}
          lines={[
            `${g.id} · ${g.level} · by ${g.createdBy}`,
            `Owner: ${g.owner}`,
            `${g.category ?? '—'}${g.priority ? ` · ${g.priority}` : ''}`,
            `${g.quarter ?? `${g.start} → ${g.due}`} · due ${g.due}`,
            `Target: ${g.target}`,
            `Rating: ${g.managerRating ? `${g.managerRating}/5` : '—'}`,
          ]}
          onPress={() => router.push({ pathname: '/team/goal/[id]', params: { id: g.id, manager: activeManager } })}>
          <View style={{ marginTop: 4 }}>
            <ProgressLine value={g.progress} />
          </View>
        </ItemCard>
      ))}
      {teamGoals.length === 0 ? <Muted>No goals for this team yet.</Muted> : null}
    </>
  );
}
