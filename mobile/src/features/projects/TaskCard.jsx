/** One row of the web task tables, as a card. */
import { Text, View } from 'react-native';
import { Muted } from '@/ui/components';
import { Badge, ItemCard } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { priorityClass } from '@/web/features/projects/data/task-data';
import { nameOf, toneOf } from './logic';
import { ProgressLine, Wrap } from './parts';

/** "A, B, C +2" like the web's assignee badges. */
const people = (ids) => `${ids.slice(0, 3).map(nameOf).join(', ')}${ids.length > 3 ? ` +${ids.length - 3}` : ''}`;

export function TaskCard({ task: t, project, status, dueTone, delayed, badges = [], onPress }) {
  const c = useColors();
  const dueColor = { danger: c.danger, warning: c.warning, primary: c.primary, muted: c.muted }[dueTone];
  return (
    <ItemCard
      title={t.name}
      badge={<Badge label={t.status} tone={status} />}
      lines={[`${t.id} · ${t.description}`, project, people(t.assignees)]}
      onPress={onPress}>
      <View style={{ gap: 6, marginTop: 4 }}>
        <Text style={{ color: dueColor, fontSize: 13, fontWeight: '700' }}>
          Due {t.dueDate}
          {delayed ? ' · delayed' : ''}
        </Text>
        <Muted style={{ fontSize: 12 }}>
          Est. delivery {t.deadline.replace('T', ' ')} · Est. / Logged {t.estimatedHours} h / {t.loggedHours} h
        </Muted>
        <ProgressLine value={t.progress} />
        <Wrap>
          <Badge label={t.priority} tone={toneOf(priorityClass(t.priority))} />
          {t.teamTask ? <Badge label="Team task" tone="muted" /> : null}
          {badges.map((b) => (
            <Badge key={b.label} label={b.label} tone={b.tone} />
          ))}
        </Wrap>
      </View>
    </ItemCard>
  );
}
