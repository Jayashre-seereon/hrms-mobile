// Web SelfAppraisal.jsx SelfAppraisalForm: purpose · supported goals · period · ratings · value proposition · submit.
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, ErrorText, Field, Muted, Row } from '@/ui/components';
import { DateField, Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { getEmployeeProfile } from '@/web/features/employees/data/employee-directory';
import { useSalaryStructures } from '@/web/features/payroll/data/salary-engine';
import { goalTone, useGoals } from '@/web/features/performance/data/goals-data';
import {
  APPRAISAL_PURPOSES,
  blankRatings,
  createSelfAppraisal,
  goalsForEmployee,
  QUARTERS,
  updateDraft,
} from '@/web/features/performance/data/self-appraisal';
import { inr } from '@/web/lib/store';
import { Box, Buttons, FileChips, notify, NumberField, opt, pickFiles, Pills, Tags, ToneBadge, Txt } from '../parts';

function Step({ title, sub, children }) {
  return (
    <Card>
      <Txt bold>{title}</Txt>
      {sub ? <Muted style={{ fontSize: 12 }}>{sub}</Muted> : null}
      {children}
    </Card>
  );
}

export function SelfAppraisalForm({ existing, onDone }) {
  const me = useCurrentUser();
  useGoals();
  const [purpose, setPurpose] = useState(existing?.purpose ?? 'Annual appraisal (increment)');
  const [quarter, setQuarter] = useState(existing?.quarter ?? QUARTERS[1]);
  const [timeline, setTimeline] = useState(existing?.timeline ?? { from: '2026-04-01', to: '2026-09-30' });
  const [goals, setGoals] = useState(existing?.goals ?? goalsForEmployee(me.id));
  const [ratings, setRatings] = useState(existing?.ratings ?? blankRatings());
  const [value, setValue] = useState(
    existing?.value ?? {
      achievements: '',
      valueCreated: '',
      justification: '',
      askedFor: '',
      expectedGrade: getEmployeeProfile(me.id).job.grade,
      expectedHikePct: null,
    },
  );
  const [attachments, setAttachments] = useState(existing?.attachments ?? []);
  const structures = useSalaryStructures().filter((s) => s.active);
  const p = getEmployeeProfile(me.id);
  const save = (submit) => {
    const payload = { purpose, quarter, timeline, goals, ratings, value, attachments, empId: me.id };
    const r = existing ? updateDraft(existing.id, payload, me, submit) : createSelfAppraisal(payload, me, submit);
    notify(r.message, 'Self-appraisal');
    if (r.ok) onDone();
  };
  const missing = ratings.filter((r) => r.self === null).length;
  const setGoal = (i, patch) => setGoals(goals.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const setRating = (i, patch) => setRatings(ratings.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  return (
    <>
      <Step title="1 · Purpose, period & timeline">
        <Select
          label="Purpose of this appraisal *"
          value={purpose}
          onChange={setPurpose}
          options={opt(APPRAISAL_PURPOSES)}
        />
        <Select label="Quarter / cycle" value={quarter} onChange={setQuarter} options={opt(QUARTERS)} />
        <DateField
          label="Timeline from"
          value={timeline.from}
          onChange={(v) => setTimeline({ ...timeline, from: v })}
        />
        <DateField label="Timeline to" value={timeline.to} onChange={(v) => setTimeline({ ...timeline, to: v })} />
        <View>
          <Row label="Current grade · CTC" value={`${p.job.grade} · ${inr(p.payroll.ctc)}`} />
          <Row label="Reporting to" value={p.job.reportingManager} />
        </View>
      </Step>

      <Step title="2 · Supported goals" sub="Your goals with live status; describe the achievement and rate yourself">
        {goals.length === 0 ? (
          <Muted style={{ fontSize: 12 }}>
            No goals on record — create goals under My Goals first, or continue without.
          </Muted>
        ) : null}
        {goals.map((g, i) => (
          <Box key={g.goalId}>
            <Txt bold>{g.title}</Txt>
            <Tags>
              <ToneBadge label={g.status} cls={goalTone(g.status)} />
              <Muted style={{ fontSize: 12 }}>{g.progress}% progress</Muted>
            </Tags>
            <Field
              label="Achievement"
              placeholder="What was achieved against this goal"
              value={g.achievement}
              onChangeText={(v) => setGoal(i, { achievement: v })}
            />
            <Pills label={g.title} value={g.selfRating} onChange={(n) => setGoal(i, { selfRating: n })} />
          </Box>
        ))}
      </Step>

      <Step title="3 · Self ratings on the evaluation parameters *">
        {ratings.map((r, i) => (
          <Box key={r.paramId}>
            <Txt bold>{r.name}</Txt>
            <Pills label={r.name} value={r.self} onChange={(n) => setRating(i, { self: n })} />
            <Field
              label="Evidence"
              placeholder="Evidence for this rating"
              value={r.note}
              onChangeText={(v) => setRating(i, { note: v })}
            />
          </Box>
        ))}
      </Step>

      <Step title="4 · Value proposition *">
        <Field
          label="Key achievements in the period"
          multiline
          value={value.achievements}
          onChangeText={(v) => setValue({ ...value, achievements: v })}
        />
        <Field
          label="Value created for the company (revenue, savings, client impact)"
          multiline
          value={value.valueCreated}
          onChangeText={(v) => setValue({ ...value, valueCreated: v })}
        />
        <Field
          label="Why this appraisal is deserved (justification) *"
          multiline
          value={value.justification}
          onChangeText={(v) => setValue({ ...value, justification: v })}
        />
        <Select
          label="Expected grade"
          value={value.expectedGrade}
          onChange={(v) => setValue({ ...value, expectedGrade: v })}
          options={structures.map((s) => ({ value: s.grade, label: `${s.grade} · ${s.name}` }))}
        />
        <NumberField
          label="Expected hike %"
          value={value.expectedHikePct}
          onChange={(v) => setValue({ ...value, expectedHikePct: v })}
        />
        <Txt bold>Supporting documents</Txt>
        <Button
          title="Choose files"
          variant="outline"
          onPress={async () => {
            const names = await pickFiles(true);
            if (names.length) setAttachments((list) => [...list, ...names]);
          }}
        />
        <FileChips files={attachments} />
      </Step>

      <Buttons>
        <Button title="Save draft" variant="outline" onPress={() => save(false)} />
        <Button title="Cancel" variant="outline" onPress={onDone} />
      </Buttons>
      <Button
        title="Submit for approval (Manager → HR → Unit Head)"
        disabled={missing > 0 || !value.justification.trim()}
        onPress={() => save(true)}
      />
      {missing > 0 ? <ErrorText>{missing} parameter(s) unrated</ErrorText> : null}
    </>
  );
}
