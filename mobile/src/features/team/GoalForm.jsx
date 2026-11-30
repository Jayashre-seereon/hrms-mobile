/** Assign a goal to a team member (web GoalForm, mode "assign"). */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { uid } from '@/features/projects/logic';
import {
  AttachmentsField,
  Buttons,
  LinkEditor,
  minDate,
  PersonSelect,
  Section,
  Strong,
  Wrap,
} from '@/features/projects/parts';
import { Button, Field, Muted } from '@/ui/components';
import { DateField, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { raiseApproval } from '@/web/features/administration/data/approval-data';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import { findEmployee, getEmployeeProfile, useDirectory } from '@/web/features/employees/data/employee-directory';
import { useManagerMap } from '@/web/features/organization/data/manager-data';
import {
  createGoal,
  GOAL_CATEGORIES,
  GOAL_LEVELS,
  GOAL_PRIORITIES,
  GOAL_QUARTERS,
  METRIC_UNITS,
  useGoals,
} from '@/web/features/performance/data/goals-data';
import { useEvalParams } from '@/web/features/performance/data/performance-config';

const QUARTER_DATES = {
  'Q1 FY27 (Apr–Jun 2026)': ['2026-04-01', '2026-06-30'],
  'Q2 FY27 (Jul–Sep 2026)': ['2026-07-01', '2026-09-30'],
  'Q3 FY27 (Oct–Dec 2026)': ['2026-10-01', '2026-12-31'],
  'Q4 FY27 (Jan–Mar 2027)': ['2027-01-01', '2027-03-31'],
  'H1 FY27': ['2026-04-01', '2026-09-30'],
  'H2 FY27': ['2026-10-01', '2027-03-31'],
  'Annual FY 2026-27': ['2026-04-01', '2027-03-31'],
};
const opt = (list) => list.map((x) => ({ value: x, label: x }));
const newMetric = (weight) => ({
  id: uid('M'),
  name: '',
  unit: 'Number',
  baseline: '',
  target: '',
  current: '',
  weight,
});

export function GoalForm({ restrictTo, onDone }) {
  const c = useColors();
  const me = useCurrentUser();
  const directory = useDirectory();
  const evalParams = useEvalParams().filter((p) => p.active);
  const allGoals = useGoals();
  const [ownerId, setOwnerId] = useState('');
  const owner = findEmployee(ownerId);
  const profile = owner ? getEmployeeProfile(owner.id) : null;
  const managerMap = useManagerMap();
  const managerRow = owner
    ? (findEmployee(managerMap[owner.id] ?? '') ??
      (profile ? directory.find((e) => e.name === profile.job.reportingManager) : undefined))
    : undefined;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState('Individual');
  const [category, setCategory] = useState('Delivery / project');
  const [priority, setPriority] = useState('High');
  const [quarter, setQuarter] = useState(GOAL_QUARTERS[1]);
  const [start, setStart] = useState(QUARTER_DATES[GOAL_QUARTERS[1]][0]);
  const [due, setDue] = useState(QUARTER_DATES[GOAL_QUARTERS[1]][1]);
  const [weight, setWeight] = useState('20');
  const [target, setTarget] = useState('');
  const [successCriteria, setSuccessCriteria] = useState('');
  const [alignedTo, setAlignedTo] = useState('');
  const [metrics, setMetrics] = useState(() => [newMetric(100)]);
  const [params, setParams] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [links, setLinks] = useState([]);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [documents, setDocuments] = useState([]);
  const [managerRemarks, setManagerRemarks] = useState('');
  const [reviewerId, setReviewerId] = useState('');
  const parents = allGoals.filter((g) => g.level !== 'Individual');

  const pickQuarter = (q) => {
    setQuarter(q);
    const d = QUARTER_DATES[q];
    if (d) {
      setStart(d[0]);
      setDue(d[1]);
    }
  };
  const weightNum = Number(weight);
  const valid =
    !!title.trim() &&
    !!owner &&
    !!start &&
    !!due &&
    due >= start &&
    weightNum >= 0 &&
    weightNum <= 100 &&
    (!!target.trim() || metrics.some((m) => m.name.trim() && m.target.trim()));
  const editMetric = (i, patch) => setMetrics((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const editMilestone = (i, patch) => setMilestones((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const submit = () => {
    if (!owner) return;
    const reviewer = reviewerId ? findEmployee(reviewerId) : managerRow;
    const { id, self } = createGoal(
      {
        title: title.trim(),
        description: description.trim(),
        level,
        ownerId: owner.id,
        owner: owner.name,
        start,
        due,
        weight: Number(weight) || 0,
        target:
          target.trim() ||
          metrics
            .filter((m) => m.name.trim())
            .map((m) => `${m.name}: ${m.target}${m.unit === 'Percentage' ? ' %' : ''}`)
            .join('; ') ||
          '—',
        managerRemarks: managerRemarks.trim(),
        documents,
        milestones,
        category,
        priority,
        quarter,
        successCriteria: successCriteria.trim(),
        metrics: metrics.filter((m) => m.name.trim()),
        evaluationParams: params,
        links,
        alignedTo: alignedTo || undefined,
        reviewerId: reviewer?.id,
        reviewer: reviewer?.name,
        ownerNotes: '',
      },
      me,
    );
    if (self) {
      // Reference the goal id so the approval record can be closed when the reviewer decides on the goal.
      raiseApproval({
        module: 'Goals',
        reference: id,
        title: `Goal · ${title.trim()}`,
        requestedBy: owner.id,
        requestedByName: owner.name,
      });
      if (reviewer)
        pushAlert({
          empId: reviewer.id,
          kind: 'review',
          to: '/emp/goals',
          title: `Goal to approve — ${owner.name}`,
          body: `${title.trim()} · ${quarter} · due ${due}. Review the metrics and approve it under My Goals (team goals) or Goals Management.`,
        });
      Alert.alert('Goals', `${id} submitted to ${reviewer?.name ?? 'your manager'} for approval`);
    } else {
      pushAlert({
        empId: owner.id,
        kind: 'review',
        to: '/emp/goals',
        title: `New goal assigned — ${title.trim()}`,
        body: `${quarter} · ${start} → ${due} · weight ${weight} %. Assigned by ${me.name}${managerRemarks ? `: ${managerRemarks}` : ''}.`,
      });
      Alert.alert('Goals', `${id} assigned to ${owner.name} — they have been notified`);
    }
    onDone(id);
  };

  return (
    <Page>
      <Header title="Assign a goal" />
      <Muted>
        Person, goal, quarter and date range, metrics and evaluation parameters, milestones, links, documents and your
        remarks. The owner is notified and the goal is active immediately.
      </Muted>

      <Section n={1} title="Person & goal">
        <PersonSelect
          label="Goal owner *"
          value={ownerId}
          onChange={setOwnerId}
          exclude={restrictTo ? directory.filter((e) => !restrictTo.includes(e.id)).map((e) => e.id) : undefined}
        />
        <Field label="Assigned by" value={`${me.name} (${me.role})`} editable={false} />
        <Field
          label="Reviewer / approver"
          editable={false}
          value={
            reviewerId
              ? (findEmployee(reviewerId)?.name ?? reviewerId)
              : managerRow
                ? `${managerRow.name} (reporting manager)`
                : (profile?.job.reportingManager ?? '—')
          }
        />
        <PersonSelect label="Change reviewer" value={reviewerId} onChange={setReviewerId} />
        <Field
          label="Goal title *"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Reduce API p95 latency to 250 ms"
        />
        <Field
          label="Description"
          multiline
          value={description}
          onChangeText={setDescription}
          placeholder="What, why and scope"
        />
        <Select label="Level" value={level} onChange={setLevel} options={opt(GOAL_LEVELS)} />
        <Select label="Category" value={category} onChange={setCategory} options={opt(GOAL_CATEGORIES)} />
        <Select label="Priority" value={priority} onChange={setPriority} options={opt(GOAL_PRIORITIES)} />
        <View style={{ gap: 4 }}>
          <Field label="Weight (%)" keyboardType="decimal-pad" value={weight} onChangeText={setWeight} />
          <Muted style={{ fontSize: 12 }}>Share of the review score</Muted>
        </View>
        <Select
          label="Aligned to (parent goal)"
          value={alignedTo || 'none'}
          onChange={(v) => setAlignedTo(v === 'none' ? '' : v)}
          options={[
            { value: 'none', label: '— none —' },
            ...parents.map((g) => ({ value: g.id, label: `${g.id} · ${g.title} (${g.level})` })),
          ]}
        />
      </Section>

      <Section n={2} title="Time" sub="Quarter presets the date range; adjust if needed">
        <Select label="Quarter / cycle" value={quarter} onChange={pickQuarter} options={opt(GOAL_QUARTERS)} />
        <DateField label="Start date *" value={start} onChange={setStart} />
        <DateField
          label="Due date *"
          value={due}
          minimumDate={minDate(start)}
          onChange={setDue}
        />
      </Section>

      <Section
        n={3}
        title="Metrics & parameters of evaluation"
        sub="How the goal is measured and which evaluation parameters it evidences">
        {metrics.map((m, i) => (
          <View key={m.id} style={{ gap: 10, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 10 }}>
            <Field
              label="Metric"
              value={m.name}
              onChangeText={(v) => editMetric(i, { name: v })}
              placeholder="e.g. p95 latency"
            />
            <Select label="Unit" value={m.unit} onChange={(v) => editMetric(i, { unit: v })} options={opt(METRIC_UNITS)} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Field label="Baseline" value={m.baseline} onChangeText={(v) => editMetric(i, { baseline: v })} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Target" value={m.target} onChangeText={(v) => editMetric(i, { target: v })} />
              </View>
            </View>
            <Field
              label="Weight"
              keyboardType="decimal-pad"
              value={String(m.weight)}
              onChangeText={(v) => editMetric(i, { weight: Number(v) || 0 })}
            />
            <Button
              title="Remove metric"
              variant="outline"
              disabled={metrics.length === 1}
              onPress={() => setMetrics((list) => list.filter((_, j) => j !== i))}
            />
          </View>
        ))}
        <Button title="Add metric" variant="outline" onPress={() => setMetrics((list) => [...list, newMetric(0)])} />
        <Field label="or a simple target" value={target} onChangeText={setTarget} placeholder="e.g. Certified by Dec" />
        <Field
          label="Success criteria (definition of done)"
          multiline
          value={successCriteria}
          onChangeText={setSuccessCriteria}
        />
        <View style={{ gap: 6 }}>
          <Strong>Evaluation parameters this goal evidences</Strong>
          <Wrap>
            {evalParams.map((p) => {
              const on = params.includes(p.name);
              return (
                <Pressable
                  key={p.id}
                  onPress={() => setParams(on ? params.filter((x) => x !== p.name) : [...params, p.name])}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    borderWidth: 1,
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderColor: on ? c.primary : c.border,
                    backgroundColor: on ? c.primarySoft : 'transparent',
                  }}>
                  <Ionicons name={on ? 'checkbox' : 'square-outline'} size={16} color={on ? c.primary : c.muted} />
                  <Text style={{ color: on ? c.primary : c.text, fontSize: 12.5 }}>
                    {p.name} · {p.weight} %
                  </Text>
                </Pressable>
              );
            })}
          </Wrap>
        </View>
      </Section>

      <Section n={4} title="Milestones, links & documents">
        {milestones.map((m, i) => (
          <View key={m.id} style={{ gap: 10, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 10 }}>
            <Field
              label="Milestone"
              value={m.title}
              onChangeText={(v) => editMilestone(i, { title: v })}
              placeholder="Milestone"
            />
            <DateField label="Due" value={m.due} onChange={(v) => editMilestone(i, { due: v })} />
            <Button
              title="Remove milestone"
              variant="outline"
              onPress={() => setMilestones((list) => list.filter((_, j) => j !== i))}
            />
          </View>
        ))}
        <Button
          title="Add milestone"
          variant="outline"
          onPress={() => setMilestones((list) => [...list, { id: uid('MS'), title: '', due, done: false }])}
        />
        <LinkEditor
          strict={false}
          links={links}
          onChange={setLinks}
          label={linkLabel}
          setLabel={setLinkLabel}
          url={linkUrl}
          setUrl={setLinkUrl}
          labelHint="Jira epic / dashboard"
        />
        <AttachmentsField
          value={documents}
          onChange={setDocuments}
          label="Documents"
          hint="Plans, baselines, references"
        />
      </Section>

      <Section n={5} title="Manager / HR remarks">
        <Field
          label="Remarks"
          multiline
          value={managerRemarks}
          onChangeText={setManagerRemarks}
          placeholder="Expectations, context, support offered — the owner sees this"
        />
      </Section>

      <Buttons>
        <Button key="cancel" title="Cancel" variant="outline" onPress={() => onDone('')} />
        <Button key="save" title="Assign goal" disabled={!valid} onPress={submit} />
      </Buttons>
    </Page>
  );
}
