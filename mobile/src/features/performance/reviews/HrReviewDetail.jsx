// Web HrReviews.jsx HrReviewDetail. mode "self" offers the acknowledgement; mode "hr" shows the confidential notes.
import { useState } from 'react';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { ackHrReview, hrReviewTone, PROFICIENCY } from '@/web/features/performance/data/hr-review-data';
import { exportReportPdf } from '@/web/lib/export-utils';
import { Box, History, InfoGrid, KV, Label, notify, Stars, Tags, ToneBadge, Txt } from '../parts';

export function HrReviewDetail({ r, mode, readOnly }) {
  const [comment, setComment] = useState('');
  const pdf = () =>
    exportReportPdf({
      title: `${r.type} — ${r.employee}`,
      subtitle: `${r.cycle} · ${r.period.from} → ${r.period.to} · by ${r.reviewer} on ${r.date} · overall ${r.overallScore ?? '—'}/5 (${r.rating || 'unrated'})`,
      columns: ['Item', 'Detail', 'Rating'],
      rows: [
        ...r.goals
          .filter((g) => g.considered)
          .map((g) => [
            `Goal: ${g.title} (${g.status})`,
            `Target ${g.target} · Achieved ${g.achieved}`,
            g.rating ?? '—',
          ]),
        ...r.skills.map((s) => [
          `Skill: ${s.skill} (${s.category})`,
          s.evidence || '—',
          s.level ? `${s.level} — ${PROFICIENCY[s.level]}` : '—',
        ]),
        ...r.params.map((p) => [`Parameter: ${p.name} (${p.weight} %)`, p.note || '—', p.rating ?? '—']),
        [
          'Context',
          `Attendance ${r.context.attendancePct ?? '—'} % · late ${r.context.lateMarks ?? '—'} · warnings ${r.context.warnings} · trainings ${r.context.trainingsCompleted} · manager review ${r.context.managerReviewId || '—'} ${r.context.managerRating}`,
          '',
        ],
        ['Achievements', r.achievements, ''],
        ['Strengths', r.strengths, ''],
        ['Improvements', r.improvements, ''],
        ['HR remarks', r.remarks, ''],
        ['Recommendation', r.recommendation, ''],
        ['Development plan', r.developmentPlan, ''],
        ['Next review', r.nextReviewOn || '—', ''],
      ],
    });
  const considered = r.goals.filter((g) => g.considered);
  return (
    <>
      <Card>
        <Txt bold style={{ fontSize: 17 }}>
          {r.type} · {r.employee}
        </Txt>
        <Muted style={{ fontSize: 12.5 }}>
          {r.id} · {r.cycle} · {r.period.from} → {r.period.to} · reviewed by {r.reviewer} on {r.date}
        </Muted>
        <Box tone="primary">
          <Txt bold>Overall</Txt>
          <Txt bold style={{ fontSize: 26 }}>
            {r.overallScore ?? '—'}
            <Muted> / 5 · {r.rating || '—'}</Muted>
          </Txt>
          <Tags>
            <Badge label={r.recommendation} tone="primary" />
            <ToneBadge label={r.status} cls={hrReviewTone(r.status)} />
          </Tags>
        </Box>
        <InfoGrid
          items={[
            ['Attendance', r.context.attendancePct !== null ? `${r.context.attendancePct} %` : '—'],
            ['Late marks', r.context.lateMarks ?? '—'],
            ['Warnings', r.context.warnings],
            ['Trainings', r.context.trainingsCompleted],
            [
              'Manager review',
              r.context.managerReviewId ? `${r.context.managerReviewId} · ${r.context.managerRating}` : '—',
            ],
          ]}
        />
      </Card>
      {considered.length > 0 ? (
        <Card>
          <Label>Goals considered</Label>
          {considered.map((g) => (
            <Box key={g.goalId}>
              <Txt bold>{g.title}</Txt>
              <Tags>
                <Badge label={g.status} tone={g.status === 'Completed' ? 'success' : 'muted'} />
                <Muted style={{ fontSize: 12 }}>{g.progress} %</Muted>
              </Tags>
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
      {r.skills.length > 0 ? (
        <Card>
          <Label>Skills</Label>
          {r.skills.map((s) => (
            <Box key={s.skill}>
              <Tags>
                <Badge label={s.category} tone="muted" />
                <Txt bold style={{ flexShrink: 1 }}>
                  {s.skill}
                </Txt>
              </Tags>
              <Tags>
                <Stars label={s.skill} value={s.level} size={16} />
                <Muted style={{ fontSize: 12 }}>{PROFICIENCY[s.level ?? 0]}</Muted>
              </Tags>
              {s.evidence ? <Muted style={{ fontSize: 12 }}>{s.evidence}</Muted> : null}
            </Box>
          ))}
        </Card>
      ) : null}
      {r.params.length > 0 ? (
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
            ['Achievements', r.achievements],
            ['Strengths', r.strengths],
            ['Areas to improve', r.improvements],
            ['HR remarks', r.remarks],
            ['Development plan', r.developmentPlan],
            ['Client / stakeholder feedback', r.context.clientFeedback],
            ['Next review', r.nextReviewOn],
            ['Documents', r.attachments.join(', ')],
            ...(mode === 'hr' ? [['Confidential HR notes', r.hrNotes]] : []),
            ['Shared with employee', r.sharedWithEmployee ? 'Yes' : 'No'],
            [
              'Employee acknowledgement',
              r.employeeAck ? `${r.employeeAck.on} — "${r.employeeAck.comment}"` : 'Pending',
            ],
          ]}
        />
      </Card>
      {mode === 'self' && !readOnly && r.status === 'Completed' && !r.employeeAck ? (
        <Box tone="gold">
          <Field
            label="Your comment (optional)"
            multiline
            value={comment}
            onChangeText={setComment}
            placeholder="Your comment (optional)"
          />
          <Button
            title="Acknowledge review"
            onPress={() => {
              ackHrReview(r.id, comment);
              notify('Review acknowledged', 'HR review');
            }}
          />
        </Box>
      ) : null}
      {mode === 'hr' ? <History items={r.history} /> : null}
      <Button title="Review PDF" variant="outline" onPress={pdf} />
    </>
  );
}
