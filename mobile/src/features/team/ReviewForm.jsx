/**
 * Manager → team-member performance review (web TeamReviewForm): basis, goals set vs achieved, parameter ratings,
 * feedback, development plan, recommendation and documents.
 */
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { AttachmentsField, Buttons, Check, OptionalDate, Section, Strong, Wrap } from '@/features/projects/parts';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import { addTeamReview, REVIEW_BASES, updateTeamReview } from '@/web/features/organization/data/manager-data';
import { useGoals } from '@/web/features/performance/data/goals-data';
import { useEvalParams } from '@/web/features/performance/data/performance-config';
import { bandFor, weightedScore } from './logic';
import { Stars } from './Stars';

const RECOMMENDATIONS = [
  'Continue in role',
  'Ready for promotion',
  'Increment recommended',
  'Needs improvement plan',
  'Extend probation',
  'Confirm employment',
];
const opt = (list) => list.map((x) => ({ value: x, label: x }));

export function ReviewForm({ empId, employee, managerId, manager, existing, onDone, teamOptions }) {
  const c = useColors();
  const allGoals = useGoals();
  const evalParams = useEvalParams();
  /** Goals pulled from the Goals module for the chosen person (or those already on the review). */
  const seedGoals = (id) =>
    existing?.goals ??
    allGoals
      .filter((g) => g.ownerId === id)
      .map((g) => ({
        goalId: g.id,
        title: g.title,
        target: g.target,
        achieved: g.progress ? `${g.progress} % complete · ${g.status}` : '',
        weight: g.weight || 25,
        rating: null,
      }));
  const [target, setTarget] = useState(existing?.empId ?? empId ?? '');
  const targetName = existing?.employee ?? teamOptions?.find((t) => t.id === target)?.name ?? employee ?? '';
  const [basis, setBasis] = useState(existing?.basis ?? REVIEW_BASES[0]);
  const [cycle, setCycle] = useState(existing?.cycle ?? 'Q2 FY27 Review');
  const [from, setFrom] = useState(existing?.period?.from ?? '2026-07-01');
  const [to, setTo] = useState(existing?.period?.to ?? '2026-09-30');
  const [goals, setGoals] = useState(() => seedGoals(target));
  const [params, setParams] = useState(
    () =>
      existing?.params ??
      evalParams
        .filter((p) => p.active)
        .map((p) => ({ paramId: p.id, name: p.name, weight: p.weight, rating: null, note: '' })),
  );
  const [feedback, setFeedback] = useState(existing?.feedback ?? '');
  const [strengths, setStrengths] = useState(existing?.strengths ?? '');
  const [improvements, setImprovements] = useState(existing?.improvements ?? '');
  const [suggestions, setSuggestions] = useState(existing?.suggestions ?? '');
  const [developmentPlan, setDevelopmentPlan] = useState(existing?.developmentPlan ?? '');
  const [recommendation, setRecommendation] = useState(existing?.recommendation ?? 'Continue in role');
  const [attachments, setAttachments] = useState(existing?.attachments ?? []);
  const [share, setShare] = useState(existing?.sharedWithEmployee ?? true);
  const [remarks, setRemarks] = useState(existing?.remarks ?? '');
  const score = weightedScore(params, goals);

  const changeTarget = (id) => {
    if (id === target) return;
    setTarget(id);
    setGoals(seedGoals(id));
  };
  const editGoal = (i, patch) => setGoals((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const editParam = (i, patch) => setParams((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const error = (message) => Alert.alert('Performance review', message);

  const save = (complete) => {
    if (!target) return error('Choose a team member.');
    if (target === managerId) return error('You cannot review yourself.');
    if (from && to && to < from) return error('Review period end must not be before its start.');
    if (!cycle.trim()) return error('Enter the cycle / title.');
    if (complete && (!feedback.trim() || params.every((p) => !p.rating)))
      return error('Descriptive feedback and at least one parameter rating are required to complete the review.');
    const payload = {
      empId: target,
      employee: targetName,
      managerId,
      manager,
      cycle,
      date: new Date().toISOString().slice(0, 10),
      rating: score ? bandFor(score) : '',
      status: complete ? 'Completed' : 'In Progress',
      strengths,
      improvements,
      remarks,
      basis,
      period: { from, to },
      goals,
      params,
      feedback,
      suggestions,
      developmentPlan,
      overallScore: score,
      recommendation,
      attachments,
      sharedWithEmployee: share,
      employeeAck: existing?.employeeAck ?? null,
    };
    if (existing) updateTeamReview(existing.id, payload);
    else addTeamReview(payload);
    if (complete && share)
      pushAlert({
        empId: target,
        kind: 'review',
        to: '/emp/appraisals',
        title: `${cycle} — review shared by ${manager}`,
        body: `Overall ${score ?? '—'}/5 (${score ? bandFor(score) : 'unrated'}) · ${recommendation}. Read the feedback and acknowledge on My Appraisals.`,
      });
    Alert.alert(
      'Performance review',
      complete
        ? `Review for ${targetName} completed — visible to HR${share ? ' and shared with the employee' : ''}.`
        : 'Draft saved.',
    );
    onDone();
  };

  return (
    <Page>
      <Header title={existing ? `Continue review ${existing.id}` : 'Team member performance review'} />
      <Muted>
        Basis of review → goals set vs achieved → ratings on evaluation parameters → descriptive feedback, suggestions,
        development plan → documents. Completed reviews are visible to HR (Performance module) and, if shared, to the
        employee for acknowledgement.
      </Muted>

      <Section n={1} title="Basis of review" sub="Why this review is being done and which period it covers">
        {teamOptions && !existing ? (
          <Select
            label="Team member *"
            value={target}
            onChange={changeTarget}
            options={teamOptions.map((t) => ({ value: t.id, label: t.name }))}
          />
        ) : (
          <Field label="Team member" value={targetName} editable={false} />
        )}
        <Select label="Basis *" value={basis} onChange={setBasis} options={opt(REVIEW_BASES)} />
        <Field label="Cycle / title *" value={cycle} onChangeText={setCycle} />
        <OptionalDate label="Review period — from" value={from} onChange={setFrom} />
        <OptionalDate label="Review period — to" value={to} onChange={setTo} />
      </Section>

      <Section
        n={2}
        title="Goals set vs achieved"
        sub="Pulled from the Goals module for this employee; add ad-hoc goals if needed">
        {goals.length === 0 ? <Muted>No goals on record for this period — add one below.</Muted> : null}
        {goals.map((g, i) => (
          <View
            key={g.goalId}
            style={{ gap: 10, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 10 }}>
            <Field label="Goal" value={g.title} onChangeText={(v) => editGoal(i, { title: v })} placeholder="Goal" />
            <Field
              label="Target set"
              value={g.target}
              onChangeText={(v) => editGoal(i, { target: v })}
              placeholder="Target"
            />
            <Field
              label="Achieved / evidence"
              multiline
              value={g.achieved}
              onChangeText={(v) => editGoal(i, { achieved: v })}
              placeholder="What was delivered"
            />
            <Field
              label="Weight"
              keyboardType="decimal-pad"
              value={String(g.weight)}
              onChangeText={(v) => editGoal(i, { weight: Number(v) || 0 })}
            />
            <View style={{ gap: 4 }}>
              <Strong>Rating</Strong>
              <Stars value={g.rating} onChange={(n) => editGoal(i, { rating: n })} />
            </View>
          </View>
        ))}
        <Button
          title="+ Add ad-hoc goal"
          variant="outline"
          onPress={() =>
            setGoals((list) => [
              ...list,
              { goalId: `ADHOC-${list.length + 1}`, title: '', target: '', achieved: '', weight: 20, rating: null },
            ])
          }
        />
      </Section>

      <Section
        n={3}
        title="Ratings on evaluation parameters"
        sub="Parameters and weights come from Master Data → Evaluation Parameters">
        {params.map((p, i) => (
          <View
            key={p.paramId}
            style={{ gap: 8, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 10 }}>
            <Wrap>
              <Strong>{p.name}</Strong>
              <Badge label={`${p.weight} %`} tone="muted" />
            </Wrap>
            <Stars value={p.rating} onChange={(n) => editParam(i, { rating: n })} />
            <Field
              label="Evidence / note"
              value={p.note}
              onChangeText={(v) => editParam(i, { note: v })}
              placeholder="Evidence / note"
            />
          </View>
        ))}
        <Card style={{ gap: 2, backgroundColor: c.primarySoft }}>
          <Strong>Overall score</Strong>
          <Strong style={{ fontSize: 24, fontWeight: '800' }}>{score ?? '—'}</Strong>
          <Muted>/ 5 · {score ? bandFor(score) : 'rate goals and parameters'}</Muted>
          <Muted style={{ fontSize: 12 }}>50 % goals · 50 % parameters (weighted)</Muted>
        </Card>
      </Section>

      <Section n={4} title="Feedback, suggestions & development">
        <View style={{ gap: 4 }}>
          <Field
            label="Descriptive feedback *"
            multiline
            value={feedback}
            onChangeText={setFeedback}
          />
          <Muted style={{ fontSize: 12 }}>Specific, evidence-based; this is what the employee reads</Muted>
        </View>
        <Field label="Strengths" multiline value={strengths} onChangeText={setStrengths} />
        <Field label="Areas to improve" multiline value={improvements} onChangeText={setImprovements} />
        <Field label="Suggestions / actions for next period" multiline value={suggestions} onChangeText={setSuggestions} />
        <Field
          label="Development plan (training, mentoring, stretch assignments)"
          multiline
          value={developmentPlan}
          onChangeText={setDevelopmentPlan}
        />
        <Select
          label="Recommendation *"
          value={recommendation}
          onChange={setRecommendation}
          options={opt(RECOMMENDATIONS)}
        />
        <AttachmentsField
          value={attachments}
          onChange={setAttachments}
          label="Documents (project closure, client feedback, certificates)"
        />
        <Field label="Private remarks (HR only)" multiline value={remarks} onChangeText={setRemarks} />
        <Check
          checked={share}
          onChange={setShare}
          label="Share the completed review with the employee (they acknowledge it on My Reviews)"
        />
      </Section>

      <Buttons>
        <Button key="draft" title="Save draft" variant="outline" onPress={() => save(false)} />
        <Button key="done" title="Complete review" onPress={() => save(true)} />
      </Buttons>
    </Page>
  );
}
