// Shared goal form (web GoalPieces GoalForm): managers / HR assign goals to people; employees self-add goals.
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { DateField, Select } from '@/ui/kit';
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
import { Attachments, Box, Buttons, Chip, Label, notify, NumberField, opt, SectionTitle, Tags } from '../parts';
import { EmployeeSearch } from '../people';

const QUARTER_DATES = {
  'Q1 FY27 (Apr–Jun 2026)': ['2026-04-01', '2026-06-30'],
  'Q2 FY27 (Jul–Sep 2026)': ['2026-07-01', '2026-09-30'],
  'Q3 FY27 (Oct–Dec 2026)': ['2026-10-01', '2026-12-31'],
  'Q4 FY27 (Jan–Mar 2027)': ['2027-01-01', '2027-03-31'],
  'H1 FY27': ['2026-04-01', '2026-09-30'],
  'H2 FY27': ['2026-10-01', '2027-03-31'],
  'Annual FY 2026-27': ['2026-04-01', '2027-03-31'],
};
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
/** Only http(s) links are stored. */
const isWebUrl = (u) => /^https?:\/\/[^\s]+$/i.test(u.trim());
const newMetric = (weight) => ({
  id: uid('M'),
  name: '',
  unit: 'Number',
  baseline: '',
  target: '',
  current: '',
  weight,
});

/**
 * mode "assign": the current user (manager / HR / admin) picks the person. mode "self": the owner is the current user.
 * `restrictTo` limits the picker (e.g. a manager's direct reports).
 */
export function GoalForm({ mode, ownerId: fixedOwner, restrictTo, onDone }) {
  const me = useCurrentUser();
  const directory = useDirectory();
  const evalParams = useEvalParams().filter((p) => p.active);
  const allGoals = useGoals();
  const [ownerId, setOwnerId] = useState(mode === 'self' ? me.id : (fixedOwner ?? ''));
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
  const [ownerNotes, setOwnerNotes] = useState('');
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
    title.trim() &&
    owner &&
    start &&
    due &&
    due >= start &&
    weightNum >= 0 &&
    weightNum <= 100 &&
    (target.trim() || metrics.some((m) => m.name.trim() && m.target.trim()));

  const setMetric = (i, patch) => setMetrics(metrics.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setMilestone = (i, patch) => setMilestones(milestones.map((x, j) => (j === i ? { ...x, ...patch } : x)));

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
        managerRemarks: mode === 'assign' ? managerRemarks.trim() : '',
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
        ownerNotes: mode === 'self' ? ownerNotes.trim() : '',
      },
      me,
    );
    if (self) {
      // The goal id is referenced so the approval-engine record can be closed when the reviewer decides.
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
      notify(`${id} submitted to ${reviewer?.name ?? 'your manager'} for approval`, 'My Goals');
    } else {
      pushAlert({
        empId: owner.id,
        kind: 'review',
        to: '/emp/goals',
        title: `New goal assigned — ${title.trim()}`,
        body: `${quarter} · ${start} → ${due} · weight ${weight} %. Assigned by ${me.name}${managerRemarks ? `: ${managerRemarks}` : ''}.`,
      });
      notify(`${id} assigned to ${owner.name} — they have been notified`, 'My Goals');
    }
    onDone(id);
  };

  return (
    <>
      <SectionTitle n={1} title="Person & goal" />
      {mode === 'self' || fixedOwner ? (
        <Field label="Goal owner *" value={`${owner?.name ?? ownerId} · ${owner?.role ?? ''}`} editable={false} />
      ) : (
        <EmployeeSearch
          label="Goal owner *"
          value={ownerId}
          onChange={setOwnerId}
          exclude={restrictTo ? directory.filter((e) => !restrictTo.includes(e.id)).map((e) => e.id) : undefined}
        />
      )}
      <Field
        label="Assigned by"
        value={mode === 'self' ? `${me.name} (self)` : `${me.name} (${me.role})`}
        editable={false}
      />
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
      {mode === 'assign' ? (
        <EmployeeSearch label="Change reviewer" value={reviewerId} onChange={setReviewerId} />
      ) : null}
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

      <SectionTitle n={2} title="Time" sub="Quarter presets the date range; adjust if needed" />
      <Select label="Quarter / cycle" value={quarter} onChange={pickQuarter} options={opt(GOAL_QUARTERS)} />
      <DateField label="Start date *" value={start} onChange={setStart} />
      <DateField
        label="Due date *"
        value={due}
        onChange={setDue}
        minimumDate={start ? new Date(`${start}T00:00:00`) : undefined}
      />

      <SectionTitle
        n={3}
        title="Metrics & parameters of evaluation"
        sub="How the goal is measured and which evaluation parameters it evidences"
      />
      {metrics.map((m, i) => (
        <Card key={m.id}>
          <Field
            label="Metric"
            value={m.name}
            onChangeText={(v) => setMetric(i, { name: v })}
            placeholder="e.g. p95 latency"
          />
          <Select label="Unit" value={m.unit} onChange={(v) => setMetric(i, { unit: v })} options={opt(METRIC_UNITS)} />
          <Field label="Baseline" value={m.baseline} onChangeText={(v) => setMetric(i, { baseline: v })} />
          <Field label="Target" value={m.target} onChangeText={(v) => setMetric(i, { target: v })} />
          <NumberField label="Weight" value={m.weight} onChange={(v) => setMetric(i, { weight: v ?? 0 })} />
          <Button
            title="Remove metric"
            variant="outline"
            disabled={metrics.length === 1}
            onPress={() => setMetrics(metrics.filter((_, j) => j !== i))}
          />
        </Card>
      ))}
      <Button title="+ Add metric" variant="outline" onPress={() => setMetrics([...metrics, newMetric(0)])} />
      <Field label="or a simple target" value={target} onChangeText={setTarget} placeholder="e.g. Certified by Dec" />
      <Field
        label="Success criteria (definition of done)"
        multiline
        value={successCriteria}
        onChangeText={setSuccessCriteria}
      />
      <View style={{ gap: 6 }}>
        <Label>Evaluation parameters this goal evidences</Label>
        <Tags>
          {evalParams.map((p) => {
            const on = params.includes(p.name);
            return (
              <Chip
                key={p.id}
                label={`${p.name} · ${p.weight} %`}
                selected={on}
                icon={on ? 'checkbox' : 'square-outline'}
                onPress={() => setParams(on ? params.filter((x) => x !== p.name) : [...params, p.name])}
              />
            );
          })}
        </Tags>
      </View>

      <SectionTitle n={4} title="Milestones, links & documents" />
      {milestones.map((m, i) => (
        <Box key={m.id}>
          <Field
            label="Milestone"
            value={m.title}
            onChangeText={(v) => setMilestone(i, { title: v })}
            placeholder="Milestone"
          />
          <DateField label="Due" value={m.due} onChange={(v) => setMilestone(i, { due: v })} />
          <Button
            title="Remove milestone"
            variant="outline"
            onPress={() => setMilestones(milestones.filter((_, j) => j !== i))}
          />
        </Box>
      ))}
      <Button
        title="+ Add milestone"
        variant="outline"
        onPress={() => setMilestones([...milestones, { id: uid('MS'), title: '', due, done: false }])}
      />
      <Field label="Link label" value={linkLabel} onChangeText={setLinkLabel} placeholder="Jira epic / dashboard" />
      <Field
        label="URL"
        value={linkUrl}
        onChangeText={setLinkUrl}
        placeholder="https://…"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      <Button
        title="Add link"
        variant="outline"
        disabled={!linkUrl.trim() || links.some((l) => l.url === linkUrl.trim())}
        onPress={() => {
          if (!isWebUrl(linkUrl)) return notify('Enter a full link starting with https://', 'My Goals');
          setLinks([...links, { label: linkLabel.trim() || linkUrl.trim(), url: linkUrl.trim() }]);
          setLinkLabel('');
          setLinkUrl('');
        }}
      />
      {links.length ? (
        <Tags>
          {links.map((l) => (
            <Chip
              key={l.url}
              label={l.label}
              icon="link-outline"
              onRemove={() => setLinks(links.filter((x) => x.url !== l.url))}
            />
          ))}
        </Tags>
      ) : null}
      <Attachments value={documents} onChange={setDocuments} label="Documents" hint="Plans, baselines, references" />

      <SectionTitle n={5} title={mode === 'assign' ? 'Manager / HR remarks' : 'Your notes'} />
      {mode === 'assign' ? (
        <Field
          label="Remarks"
          multiline
          value={managerRemarks}
          onChangeText={setManagerRemarks}
          placeholder="Expectations, context, support offered — the owner sees this"
        />
      ) : (
        <Field
          label="Notes"
          multiline
          value={ownerNotes}
          onChangeText={setOwnerNotes}
          placeholder="Why this goal, how you plan to achieve it"
        />
      )}
      <Buttons>
        <Button title="Cancel" variant="outline" onPress={() => onDone('')} />
        <Button
          title={mode === 'assign' ? 'Assign goal' : 'Submit goal for approval'}
          disabled={!valid}
          onPress={submit}
        />
      </Buttons>
    </>
  );
}
