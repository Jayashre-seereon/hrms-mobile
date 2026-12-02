import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { MyAppraisalCycles } from '@/features/performance/appraisals/AppraisalCycles';
import { useMyRecords } from '@/features/performance/appraisals/useMyRecords';
import { Gate } from '@/features/performance/Gate';
import { Box, Empty, Heading, notify, Tags, ToneBadge, Txt } from '@/features/performance/parts';
import { ReviewHistory } from '@/features/performance/reviews/ReviewHistory';
import { Button, Card, Muted } from '@/ui/components';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { appraisalStatusTone, renderHrAppraisalLetter } from '@/web/features/performance/data/appraisal-data';
import { pipTone } from '@/web/features/performance/data/pip-data';
import { appraisalTone } from '@/web/features/performance/data/self-appraisal';

/** A record shared with me: tap to read; gold border until acknowledged. */
function SharedCard({ ack, title, tag, when, onOpen, action, children }) {
  const c = useColors();
  return (
    <Pressable onPress={onOpen} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <Card style={ack ? undefined : { borderColor: c.gold }}>
        <Tags>
          <Txt bold>{title}</Txt>
          {tag}
        </Tags>
        <Muted style={{ fontSize: 12 }}>{when}</Muted>
        {children}
        <Txt small color={ack ? c.primary : c.danger}>
          {ack ? `Acknowledged ${ack.on}` : 'Acknowledgement pending'}
        </Txt>
        <Button title={action} variant="outline" onPress={onOpen} />
      </Card>
    </Pressable>
  );
}

function MyAppraisals() {
  const router = useRouter();
  const c = useColors();
  const { me, mine, live, editable, shared, hrShared, myPips, hrAppraisals } = useMyRecords();
  const go = (kind, id) => router.push(`/my-appraisals/${kind}/${encodeURIComponent(id)}`);

  return (
    <Page>
      <Header title="My Appraisals" />
      <Muted>
        Self-appraisal → Manager → HR → Unit Head → HR applies the pay grade and issues your letter. Outcomes reflect on
        your dashboard, salary structure and payslips.
      </Muted>
      <Button
        title={editable ? 'Continue self-appraisal' : '+ New self-appraisal'}
        disabled={Boolean(live) && !editable}
        onPress={() => router.push('/my-appraisals/self-appraisal')}
      />
      {live && !editable ? (
        <Box tone="gold">
          <Txt>
            Your <Txt bold>{live.purpose}</Txt> ({live.quarter}) is in progress.
          </Txt>
          <Tags>
            <ToneBadge label={live.stage} cls={appraisalTone(live.stage)} />
          </Tags>
        </Box>
      ) : null}

      {/* HR-started Self → HOD → HR cycles: the Self Appraisal stage is filled in here. */}
      <MyAppraisalCycles employeeId={me.id} />

      <Heading title="My self-appraisals" icon="clipboard-outline" />
      {mine.length === 0 ? (
        <Empty>No self-appraisals yet — raise one when a cycle opens or when you want a grade / pay review.</Empty>
      ) : null}
      {mine.map((a) => (
        <ItemCard
          key={a.id}
          title={a.purpose}
          badge={<ToneBadge label={a.stage} cls={appraisalTone(a.stage)} />}
          lines={[
            `${a.id} · ${a.quarter}`,
            `Timeline: ${a.timeline.from} → ${a.timeline.to}`,
            `Asked for: ${a.value.expectedGrade} · ${a.value.expectedHikePct ?? '—'} %`,
            `Outcome: ${a.outcome ? `${a.outcome.previousGrade} → ${a.outcome.newGrade} · +${a.outcome.hikePct} %` : '—'}`,
          ]}
          onPress={() => go('self', a.id)}>
          <Txt small bold color={c.primary} style={{ textAlign: 'right' }}>
            Open
          </Txt>
        </ItemCard>
      ))}

      <Heading
        title="Manager reviews shared with me"
        sub="Detailed reviews your reporting manager completed and shared — read the feedback and acknowledge."
      />
      {shared.length === 0 ? <Empty>No manager reviews shared yet.</Empty> : null}
      {shared.map((r) => (
        <SharedCard
          key={r.id}
          ack={r.employeeAck}
          title={r.cycle}
          tag={<Badge label={r.basis ?? 'Performance review'} tone="muted" />}
          when={`${r.date} · ${r.manager}`}
          action="Read & acknowledge"
          onOpen={() => go('review', r.id)}>
          <Txt>
            Overall <Txt bold>{r.overallScore ?? '—'}/5</Txt> · {r.rating || '—'}
            {r.recommendation ? ` · ${r.recommendation}` : ''}
          </Txt>
          {r.feedback ? (
            <Txt small lines={2} color={c.muted}>
              {r.feedback}
            </Txt>
          ) : null}
        </SharedCard>
      ))}

      <Heading
        title="HR reviews shared with me"
        sub="Detailed reviews run by HR — skills, evaluation parameters, goals considered and recommendation. Read and acknowledge."
      />
      {hrShared.length === 0 ? <Empty>No HR reviews shared yet.</Empty> : null}
      {hrShared.map((r) => (
        <SharedCard
          key={r.id}
          ack={r.employeeAck}
          title={r.cycle}
          tag={<Badge label={r.type} tone="muted" />}
          when={`${r.date} · ${r.reviewer}`}
          action="Read & acknowledge"
          onOpen={() => go('hr-review', r.id)}>
          <Txt>
            Overall <Txt bold>{r.overallScore ?? '—'}/5</Txt> · {r.rating || '—'} · {r.recommendation}
          </Txt>
          {r.remarks ? (
            <Txt small lines={2} color={c.muted}>
              {r.remarks}
            </Txt>
          ) : null}
        </SharedCard>
      ))}

      {myPips.length > 0 ? (
        <>
          <Heading
            title="My improvement plans"
            sub="Plans raised for you with objectives, checkpoints and the people supporting you. Read and acknowledge."
          />
          {myPips.map((p) => (
            <SharedCard
              key={p.id}
              ack={p.employeeAck}
              title={p.id}
              tag={<ToneBadge label={p.status} cls={pipTone(p.status)} />}
              when={`${p.start} → ${p.end}`}
              action="Open plan"
              onOpen={() => go('pip', p.id)}>
              <Txt>{p.reason}</Txt>
              <Muted style={{ fontSize: 12 }}>
                {p.objectives.filter((o) => o.done).length}/{p.objectives.length} objectives met ·{' '}
                {p.cadence ?? 'weekly'} checkpoints · raised by {p.raisedBy}
              </Muted>
            </SharedCard>
          ))}
        </>
      ) : null}

      {hrAppraisals.length > 0 ? (
        <>
          <Heading title="Appraisals applied by HR" />
          {hrAppraisals.map((a) => (
            <Card key={a.id}>
              <Tags>
                <Txt bold>{a.purpose}</Txt>
                <ToneBadge label={a.status} cls={appraisalStatusTone(a.status)} />
              </Tags>
              <Muted style={{ fontSize: 12 }}>{a.cycle}</Muted>
              <Txt>
                {a.method} · +{a.percentage} % · grade {a.grade} → {a.newGrade} · effective {a.effectiveFrom}
              </Txt>
              {a.whyHappened ? (
                <Txt small lines={2} color={c.muted}>
                  {a.whyHappened}
                </Txt>
              ) : null}
              {a.letterRef ? (
                <>
                  <Txt small color={c.primary}>
                    {a.letterType} {a.letterRef}
                  </Txt>
                  <Button
                    title="Download letter"
                    variant="outline"
                    onPress={() => {
                      if (!renderHrAppraisalLetter(a)) notify(`No ${a.letterType} template available`, 'Appraisal');
                    }}
                  />
                </>
              ) : null}
            </Card>
          ))}
        </>
      ) : null}

      <Heading title="Review history" sub="Quarterly (goal) reviews and annual appraisal forms run by HR." />
      <ReviewHistory empId={me.id} who="self" onOpen={(r) => go('form', r.id)} />
    </Page>
  );
}

/** My Appraisals (web /emp/appraisals). */
export default function MyAppraisalsScreen() {
  return (
    <Gate path="/emp/appraisals" module="performance" title="My Appraisals">
      <MyAppraisals />
    </Gate>
  );
}
