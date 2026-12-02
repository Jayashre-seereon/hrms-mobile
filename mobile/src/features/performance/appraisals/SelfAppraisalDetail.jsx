// Web SelfAppraisal.jsx SelfAppraisalDetail: stepper, goals, ratings, value, approvals, outcome and history.
import { Button, Card, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { appraisalTone, renderAppraisalLetter, STAGE_FLOW } from '@/web/features/performance/data/self-appraisal';
import { inr } from '@/web/lib/store';
import { Box, FileChips, History, InfoGrid, KV, Label, notify, Stepper, Tags, ToneBadge, Txt } from '../parts';

export function SelfAppraisalDetail({ a }) {
  const idx =
    a.stage === 'Sent back' ? 0 : a.stage === 'Rejected' ? STAGE_FLOW.indexOf('Approved') : STAGE_FLOW.indexOf(a.stage);
  return (
    <>
      <Stepper
        steps={STAGE_FLOW.map((s) => (s === 'Draft' ? 'Self-appraisal' : s))}
        active={idx}
        failed={a.stage === 'Rejected'}
        title={`${a.purpose} · ${a.quarter}`}
        badge={<ToneBadge label={a.stage} cls={appraisalTone(a.stage)} />}
      />
      <InfoGrid
        items={[
          ['Employee', `${a.employee} · ${a.designation}`],
          ['Timeline', `${a.timeline.from} → ${a.timeline.to}`],
          ['Asked for', `${a.value.expectedGrade} · ${a.value.expectedHikePct ?? '—'} %`],
          ['Submitted', a.submittedOn ?? '—'],
        ]}
      />
      <Card>
        <Label>Supported goals</Label>
        {a.goals.map((g) => (
          <Box key={g.goalId}>
            <Tags style={{ justifyContent: 'space-between' }}>
              <Txt bold style={{ flexShrink: 1 }}>
                {g.title}
              </Txt>
              <Badge label={`${g.selfRating ?? '—'}/5`} tone="muted" />
            </Tags>
            <Muted style={{ fontSize: 12 }}>
              {g.status} · {g.progress}% · {g.achievement || '—'}
            </Muted>
          </Box>
        ))}
        {a.goals.length === 0 ? <Muted style={{ fontSize: 12 }}>—</Muted> : null}
      </Card>
      <Card>
        <Label>Self ratings</Label>
        {a.ratings.map((r) => (
          <Box key={r.paramId}>
            <Tags style={{ justifyContent: 'space-between' }}>
              <Txt style={{ flexShrink: 1 }}>{r.name}</Txt>
              <Badge label={`${r.self ?? '—'}/5`} tone="muted" />
            </Tags>
            {r.note ? <Muted style={{ fontSize: 12 }}>{r.note}</Muted> : null}
          </Box>
        ))}
      </Card>
      <Card>
        <KV
          items={[
            ['Achievements', a.value.achievements],
            ['Value created', a.value.valueCreated],
            ['Justification', a.value.justification],
          ]}
        />
        <FileChips files={a.attachments} />
      </Card>
      {a.approvals.length > 0 ? (
        <Card>
          <Label>Approvals</Label>
          {a.approvals.map((x, i) => (
            <Box key={i}>
              <Txt bold>
                {x.step} · {x.by}
              </Txt>
              <Tags>
                <Badge label={`${x.decision} · ${x.on}`} tone={x.decision === 'Approved' ? 'success' : 'danger'} />
              </Tags>
              <Muted style={{ fontSize: 12 }}>
                {x.comments}
                {x.rating ? ` · rating ${x.rating}/5` : ''}
                {x.recommendedGrade ? ` · recommends ${x.recommendedGrade}` : ''}
                {x.recommendedHikePct != null ? ` / ${x.recommendedHikePct} %` : ''}
              </Muted>
            </Box>
          ))}
        </Card>
      ) : null}
      {a.outcome ? (
        <Box tone="primary">
          <Txt bold>
            Applied on {a.outcome.appliedOn} by {a.outcome.appliedBy}
          </Txt>
          <InfoGrid
            items={[
              ['Grade', `${a.outcome.previousGrade} → ${a.outcome.newGrade}`],
              ['CTC', `${inr(a.outcome.previousCtc)} → ${inr(a.outcome.newCtc)}`],
              ['Hike', `${a.outcome.hikePct} %`],
              ['Effective', a.outcome.effectiveFrom],
            ]}
          />
          <Txt small>
            {a.outcome.letterType} {a.outcome.letterRef} · {a.outcome.remarks}
          </Txt>
          <Button
            title="Download letter"
            variant="outline"
            onPress={() => {
              if (!renderAppraisalLetter(a))
                notify(`No active ${a.outcome.letterType} template in Doc Master`, 'Appraisal');
            }}
          />
        </Box>
      ) : null}
      <History items={a.history} />
    </>
  );
}
