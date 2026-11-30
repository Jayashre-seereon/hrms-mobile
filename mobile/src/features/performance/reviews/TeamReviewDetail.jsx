// Web TeamReviewForm.jsx TeamReviewDetail. mode "self" hides the private remarks and offers the acknowledgement.
import { useState } from 'react';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { exportReportPdf } from '@/web/lib/export-utils';
import { Box, KV, Label, Stars, Tags, Txt } from '../parts';

export function TeamReviewDetail({ r, mode, onAck }) {
  const [comment, setComment] = useState('');
  const pdf = () =>
    exportReportPdf({
      title: `${r.cycle} — ${r.employee}`,
      subtitle: `${r.basis ?? 'Performance review'} · by ${r.manager} · ${r.date} · overall ${r.overallScore ?? '—'}/5 (${r.rating || 'unrated'})`,
      columns: ['Item', 'Detail', 'Rating'],
      rows: [
        ...(r.goals ?? []).map((g) => [
          `Goal: ${g.title}`,
          `Target ${g.target} · Achieved ${g.achieved}`,
          g.rating ?? '—',
        ]),
        ...(r.params ?? []).map((p) => [`Parameter: ${p.name} (${p.weight} %)`, p.note || '—', p.rating ?? '—']),
        ['Feedback', r.feedback ?? '', ''],
        ['Suggestions', r.suggestions ?? '', ''],
        ['Development plan', r.developmentPlan ?? '', ''],
        ['Recommendation', r.recommendation ?? '', ''],
      ],
    });
  return (
    <>
      <Card>
        <Txt bold style={{ fontSize: 17 }}>
          {r.cycle} · {r.employee}
        </Txt>
        <Muted style={{ fontSize: 12.5 }}>
          {r.basis ?? 'Performance review'} · {r.period ? `${r.period.from} → ${r.period.to} · ` : ''}by {r.manager} on{' '}
          {r.date}
        </Muted>
        <Box tone="primary">
          <Txt bold>Overall</Txt>
          <Txt bold style={{ fontSize: 26 }}>
            {r.overallScore ?? '—'}
            <Muted> / 5 · {r.rating || '—'}</Muted>
          </Txt>
          <Tags>
            {r.recommendation ? <Badge label={r.recommendation} tone="primary" /> : null}
            <Badge label={r.status} tone={r.status === 'Completed' ? 'success' : 'warning'} />
          </Tags>
        </Box>
      </Card>
      {r.goals && r.goals.length > 0 ? (
        <Card>
          <Label>Goals</Label>
          {r.goals.map((g) => (
            <Box key={g.goalId}>
              <Txt bold>{g.title}</Txt>
              <Muted style={{ fontSize: 12 }}>Target: {g.target}</Muted>
              <Muted style={{ fontSize: 12 }}>Achieved: {g.achieved}</Muted>
              <Tags style={{ justifyContent: 'space-between' }}>
                <Muted style={{ fontSize: 12 }}>Weight {g.weight} %</Muted>
                <Stars label={g.title} value={g.rating} size={16} />
              </Tags>
            </Box>
          ))}
        </Card>
      ) : null}
      {r.params && r.params.length > 0 ? (
        <Card>
          <Label>Evaluation parameters</Label>
          {r.params.map((p) => (
            <Box key={p.paramId}>
              <Tags style={{ justifyContent: 'space-between' }}>
                <Txt style={{ flexShrink: 1 }}>
                  {p.name} <Muted style={{ fontSize: 12 }}>{p.weight} %</Muted>
                </Txt>
                <Stars label={p.name} value={p.rating} size={16} />
              </Tags>
              {p.note ? <Muted style={{ fontSize: 12 }}>{p.note}</Muted> : null}
            </Box>
          ))}
        </Card>
      ) : null}
      <Card>
        <KV
          items={[
            ['Feedback', r.feedback ?? '—'],
            ['Strengths', r.strengths],
            ['Areas to improve', r.improvements],
            ['Suggestions', r.suggestions ?? ''],
            ['Development plan', r.developmentPlan ?? ''],
            ['Documents', (r.attachments ?? []).join(', ')],
            ...(mode !== 'self' ? [['Private remarks', r.remarks]] : []),
            ['Shared with employee', r.sharedWithEmployee ? 'Yes' : 'No'],
            [
              'Employee acknowledgement',
              r.employeeAck ? `${r.employeeAck.on} — "${r.employeeAck.comment}"` : 'Pending',
            ],
          ]}
        />
      </Card>
      {mode === 'self' && r.status === 'Completed' && !r.employeeAck && onAck ? (
        <Box tone="gold">
          <Field
            label="Your comment (optional)"
            multiline
            value={comment}
            onChangeText={setComment}
            placeholder="Your comment (optional)"
          />
          <Button title="Acknowledge review" onPress={() => onAck(comment)} />
        </Box>
      ) : null}
      <Button title="Review PDF" variant="outline" onPress={pdf} />
    </>
  );
}
