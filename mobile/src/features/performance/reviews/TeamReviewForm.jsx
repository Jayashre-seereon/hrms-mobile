// Detailed manager → team-member performance review (web TeamReviewForm.jsx TeamReviewForm): basis, goals set vs
// achieved, parameter ratings, feedback, suggestions, development plan, recommendation and documents.
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, DateField, Select } from '@/ui/kit';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import { addTeamReview, REVIEW_BASES, updateTeamReview } from '@/web/features/organization/data/manager-data';
import { useGoals } from '@/web/features/performance/data/goals-data';
import { useEvalParams } from '@/web/features/performance/data/performance-config';
import {
  Attachments,
  Box,
  Buttons,
  CheckRow,
  notify,
  NumberField,
  opt,
  SectionTitle,
  Stars,
  Tags,
  Txt,
} from '../parts';
import { bandFor, weightedScore } from './score';

const RECOMMENDATIONS = [
  'Continue in role',
  'Ready for promotion',
  'Increment recommended',
  'Needs improvement plan',
  'Extend probation',
  'Confirm employment',
];

export function TeamReviewForm({ empId, employee, managerId, manager, existing, onDone, teamOptions }) {
  const allGoals = useGoals();
  const evalParams = useEvalParams();
  const [target, setTarget] = useState(existing?.empId ?? empId ?? '');
  const targetName = existing?.employee ?? teamOptions?.find((t) => t.id === target)?.name ?? employee ?? '';
  const [basis, setBasis] = useState(existing?.basis ?? REVIEW_BASES[0]);
  const [cycle, setCycle] = useState(existing?.cycle ?? 'Q2 FY27 Review');
  const [from, setFrom] = useState(existing?.period?.from ?? '2026-07-01');
  const [to, setTo] = useState(existing?.period?.to ?? '2026-09-30');
  const seededGoals =
    existing?.goals ??
    allGoals
      .filter((g) => g.ownerId === target)
      .map((g) => ({
        goalId: g.id,
        title: g.title,
        target: g.target,
        achieved: g.progress ? `${g.progress} % complete · ${g.status}` : '',
        weight: g.weight || 25,
        rating: null,
      }));
  const [goals, setGoals] = useState(seededGoals);
  const [goalsKey, setGoalsKey] = useState(target);
  if (goalsKey !== target) {
    setGoalsKey(target);
    setGoals(seededGoals);
  }
  const [params, setParams] = useState(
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

  const say = (message) => notify(message, 'Performance review');
  const save = (complete) => {
    if (!target) return say('Choose a team member.');
    if (target === managerId) return say('You cannot review yourself.');
    if (from && to && to < from) return say('Review period end must not be before its start.');
    if (!cycle.trim()) return say('Enter the cycle / title.');
    if (complete && (!feedback.trim() || params.every((p) => !p.rating)))
      return say('Descriptive feedback and at least one parameter rating are required to complete the review.');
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
    say(
      complete
        ? `Review for ${targetName} completed — visible to HR${share ? ' and shared with the employee' : ''}.`
        : 'Draft saved.',
    );
    onDone();
  };
  const addGoal = () =>
    setGoals([
      ...goals,
      { goalId: `ADHOC-${goals.length + 1}`, title: '', target: '', achieved: '', weight: 20, rating: null },
    ]);
  const setGoal = (i, patch) => setGoals(goals.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setParam = (i, patch) => setParams(params.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <>
      <SectionTitle n={1} title="Basis of review" sub="Why this review is being done and which period it covers" />
      {teamOptions && !existing ? (
        <Select
          label="Team member *"
          placeholder="Select"
          value={target}
          onChange={setTarget}
          options={teamOptions.map((t) => ({ value: t.id, label: t.name }))}
        />
      ) : (
        <Field label="Team member" value={targetName} editable={false} />
      )}
      <Select label="Basis *" value={basis} onChange={setBasis} options={opt(REVIEW_BASES)} />
      <Field label="Cycle / title *" value={cycle} onChangeText={setCycle} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <DateField label="Review period from" value={from} onChange={setFrom} />
        </View>
        <View style={{ flex: 1 }}>
          <DateField label="to" value={to} onChange={setTo} />
        </View>
      </View>

      <SectionTitle
        n={2}
        title="Goals set vs achieved"
        sub="Pulled from the Goals module for this employee; add ad-hoc goals if needed"
      />
      {goals.length === 0 ? (
        <Card>
          <Muted style={{ textAlign: 'center' }}>No goals on record for this period — add one below.</Muted>
        </Card>
      ) : null}
      {goals.map((g, i) => (
        <Card key={`${target}-${g.goalId}`}>
          <Field label="Goal" value={g.title} onChangeText={(v) => setGoal(i, { title: v })} placeholder="Goal" />
          <Field
            label="Target set"
            value={g.target}
            onChangeText={(v) => setGoal(i, { target: v })}
            placeholder="Target"
          />
          <Field
            label="Achieved / evidence"
            multiline
            value={g.achieved}
            onChangeText={(v) => setGoal(i, { achieved: v })}
            placeholder="What was delivered"
          />
          <NumberField label="Weight" value={g.weight} onChange={(v) => setGoal(i, { weight: v ?? 0 })} />
          <View style={{ gap: 4 }}>
            <Muted style={{ fontSize: 12 }}>Rating</Muted>
            <Stars label={g.title || 'Goal'} value={g.rating} onChange={(n) => setGoal(i, { rating: n })} />
          </View>
        </Card>
      ))}
      <Button title="+ Add ad-hoc goal" variant="outline" onPress={addGoal} />

      <SectionTitle
        n={3}
        title="Ratings on evaluation parameters"
        sub="Parameters and weights come from Master Data → Evaluation Parameters"
      />
      {params.map((p, i) => (
        <Card key={p.paramId}>
          <Tags style={{ justifyContent: 'space-between' }}>
            <Txt bold style={{ flexShrink: 1 }}>
              {p.name}
            </Txt>
            <Badge label={`${p.weight} %`} tone="muted" />
          </Tags>
          <Stars label={p.name} value={p.rating} onChange={(n) => setParam(i, { rating: n })} />
          <Field
            label="Evidence / note"
            value={p.note}
            onChangeText={(v) => setParam(i, { note: v })}
            placeholder="Evidence / note"
          />
        </Card>
      ))}
      <Box tone="primary">
        <Txt bold>Overall score</Txt>
        <Txt bold style={{ fontSize: 26 }}>
          {score ?? '—'}
          <Muted> / 5 · {score ? bandFor(score) : 'rate goals and parameters'}</Muted>
        </Txt>
        <Muted style={{ fontSize: 12 }}>50 % goals · 50 % parameters (weighted)</Muted>
      </Box>

      <SectionTitle n={4} title="Feedback, suggestions & development" />
      <View style={{ gap: 4 }}>
        <Field label="Descriptive feedback *" multiline value={feedback} onChangeText={setFeedback} />
        <Muted style={{ fontSize: 12 }}>Specific, evidence-based; this is what the employee reads</Muted>
      </View>
      <Field label="Strengths" multiline value={strengths} onChangeText={setStrengths} />
      <Field label="Areas to improve" multiline value={improvements} onChangeText={setImprovements} />
      <Field
        label="Suggestions / actions for next period"
        multiline
        value={suggestions}
        onChangeText={setSuggestions}
      />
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
      <Attachments
        value={attachments}
        onChange={setAttachments}
        label="Documents (project closure, client feedback, certificates)"
      />
      <Field label="Private remarks (HR only)" multiline value={remarks} onChangeText={setRemarks} />
      <CheckRow checked={share} onPress={() => setShare(!share)} label="Share the completed review with the employee">
        <Txt>Share the completed review with the employee (they acknowledge it on My Reviews)</Txt>
      </CheckRow>
      <Buttons>
        <Button title="Save draft" variant="outline" onPress={() => save(false)} />
        <Button title="Complete review" onPress={() => save(true)} />
      </Buttons>
    </>
  );
}
