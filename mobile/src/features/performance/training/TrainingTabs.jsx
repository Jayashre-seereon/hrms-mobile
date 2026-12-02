// The three tabs of My Trainings (web MyTrainingView.jsx): assigned, calendar and getting-started resources.
import { View } from 'react-native';
import { Button, Card, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  assignTone,
  renderTrainingCertificate,
  renderTrainingReviewPdf,
  TRAINING_REVIEW_PARAMS,
  useResources,
  useTrainingCatalog,
} from '@/web/features/performance/data/training-assign';
import { Box, Empty, LinkRow, openUrl, ProgressLine, safeUrl, Tags, ToneBadge, Txt } from '../parts';

const CALENDAR_TONE = { Completed: 'success', Ongoing: 'warning', Planned: 'muted', Cancelled: 'danger' };

function AssignmentCard({ a, onOpen }) {
  const c = useColors();
  return (
    <Card>
      <Tags>
        <ToneBadge label={a.status} cls={assignTone(a.status)} />
        {a.mandatory ? <Badge label="Mandatory" tone="danger" /> : null}
        <Muted style={{ marginLeft: 'auto', fontSize: 12 }}>Due {a.dueDate}</Muted>
      </Tags>
      <Txt bold style={{ fontSize: 15 }}>
        {a.training}
      </Txt>
      <Muted style={{ fontSize: 12 }}>
        Assigned by {a.assignedBy} on {a.assignedOn}
        {a.purpose ? ` · ${a.purpose}` : ''}
        {a.mode ? ` · ${a.mode}` : ''}
        {a.durationHours ? ` · ${a.durationHours} h` : ''}
      </Muted>
      {a.description ? (
        <Txt small lines={2} color={c.muted}>
          {a.description}
        </Txt>
      ) : null}
      {(a.links?.length ?? 0) > 0 ? (
        <Tags style={{ gap: 12 }}>
          {a.links.map((l) => (
            <LinkRow key={l.url} label={l.label} url={safeUrl(l.url)} />
          ))}
        </Tags>
      ) : null}
      {a.includeInGoals ? (
        <Txt small color={c.primary}>
          Linked to your goals{a.goalId ? ` (${a.goalId})` : ''}
        </Txt>
      ) : null}
      <ProgressLine label="Completion" value={a.progress} />
      {a.review ? (
        <Box tone="primary">
          <Txt bold small>
            Review · {a.review.overall}/5 · {a.review.outcome} · {a.review.recommendation}
          </Txt>
          {TRAINING_REVIEW_PARAMS.map(([k, label]) => (
            <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Muted style={{ fontSize: 12, flex: 1 }}>{label}</Muted>
              <Txt bold small>
                {a.review.ratings[k]}/5
              </Txt>
            </View>
          ))}
          {a.review.learnings ? <Muted style={{ fontSize: 12 }}>{a.review.learnings}</Muted> : null}
          <Button title="Review report" variant="outline" onPress={() => renderTrainingReviewPdf(a)} />
          {a.certificateRef ? (
            <Button
              title={`Certificate ${a.certificateRef}`}
              variant="outline"
              onPress={() => renderTrainingCertificate(a)}
            />
          ) : null}
        </Box>
      ) : null}
      {!a.review && a.evaluation ? (
        <Box tone="muted">
          <Txt small>
            <Txt bold small>
              Evaluation:{' '}
            </Txt>
            {a.evaluation}
            {a.score ? ` · score ${a.score}` : ''}
          </Txt>
        </Box>
      ) : null}
      <Button title="Open training" onPress={() => onOpen(a)} />
    </Card>
  );
}

export function AssignedTab({ assignments, onOpen }) {
  if (!assignments.length) return <Empty>No trainings are assigned to you right now.</Empty>;
  return assignments.map((a) => <AssignmentCard key={a.id} a={a} onOpen={onOpen} />);
}

export function CalendarTab() {
  const trainings = useTrainingCatalog();
  if (!trainings.length) return <Empty>No trainings in the calendar.</Empty>;
  return trainings.map((t) => (
    <Card key={t.id}>
      <Tags style={{ justifyContent: 'space-between' }}>
        <Badge label={t.type} tone="muted" />
        <Badge label={t.status} tone={CALENDAR_TONE[t.status] ?? 'muted'} />
      </Tags>
      <Txt bold style={{ fontSize: 15 }}>
        {t.title}
      </Txt>
      <Muted style={{ fontSize: 12.5 }}>{t.description}</Muted>
      <Muted style={{ fontSize: 12 }}>
        {t.trainer} · {t.mode} · {t.durationHours} h
      </Muted>
      <Muted style={{ fontSize: 12 }}>
        {t.start} → {t.end} · deadline {t.deadline}
      </Muted>
      <Muted style={{ fontSize: 12 }}>
        {t.branch} · {t.location}
      </Muted>
      {(t.links?.length ?? 0) > 0 ? (
        <Tags style={{ gap: 12 }}>
          {t.links.map((l) => (
            <LinkRow key={l.url} label={l.label} url={/^https?:\/\//i.test(l.url) ? l.url : null} />
          ))}
        </Tags>
      ) : null}
    </Card>
  ));
}

export function ResourcesTab() {
  const resources = useResources();
  return resources.map((r) => {
    const configured = Boolean(r.url) && r.url !== '#';
    return (
      <Card key={r.id}>
        <Tags style={{ justifyContent: 'space-between' }}>
          <Badge label={r.category} tone="muted" />
          <Muted style={{ fontSize: 12 }}>{r.format}</Muted>
        </Tags>
        <Txt bold style={{ fontSize: 15 }}>
          {r.title}
        </Txt>
        <Muted style={{ fontSize: 12.5 }}>{r.description}</Muted>
        <Muted style={{ fontSize: 12 }}>
          {r.duration} · {r.audience}
        </Muted>
        <Button
          title={configured ? 'Open resource' : 'Link not configured'}
          variant="outline"
          disabled={!configured}
          onPress={() => safeUrl(r.url) && openUrl(safeUrl(r.url))}
        />
      </Card>
    );
  });
}
