import { Pressable, View } from 'react-native';
import { Card, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { goalTone } from '@/web/features/performance/data/goals-data';
import { ProgressLine, Tags, ToneBadge, Txt } from '../parts';

export function GoalCard({ g, onOpen, showOwner }) {
  const c = useColors();
  const done = g.milestones.filter((m) => m.done).length;
  return (
    <Pressable onPress={onOpen} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <Card>
        <Tags>
          <Badge label={g.level} tone="muted" />
          <ToneBadge label={g.status} cls={goalTone(g.status)} />
          {g.priority ? <Badge label={g.priority} tone="muted" /> : null}
          <Muted style={{ marginLeft: 'auto', fontSize: 12 }}>{g.id}</Muted>
        </Tags>
        <View style={{ gap: 2 }}>
          <Txt bold style={{ fontSize: 15 }}>
            {g.title}
          </Txt>
          {g.description ? (
            <Txt small lines={2} color={c.muted}>
              {g.description}
            </Txt>
          ) : null}
        </View>
        <Muted style={{ fontSize: 12 }}>
          {showOwner ? `${g.owner} · ` : ''}
          {g.quarter ?? `${g.start} → ${g.due}`} · target {g.target} · weight {g.weight}%
        </Muted>
        <Muted style={{ fontSize: 12 }}>
          {g.category ?? '—'}
          {(g.metrics?.length ?? 0) > 0 ? ` · ${g.metrics.length} metric(s)` : ''}
          {g.milestones.length ? ` · ${done}/${g.milestones.length} milestones` : ''} · assigned by {g.createdBy}
        </Muted>
        <ProgressLine value={g.progress} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Muted style={{ fontSize: 12, flexShrink: 1 }}>
            {g.managerRating
              ? `Manager ${g.managerRating}/5 · ${g.rating}`
              : g.selfRating
                ? `Self ${g.selfRating}/5`
                : 'Not rated yet'}
          </Muted>
          <Txt small bold color={c.primary}>
            Open
          </Txt>
        </View>
      </Card>
    </Pressable>
  );
}
