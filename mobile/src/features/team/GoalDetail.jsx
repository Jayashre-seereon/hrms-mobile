/** Goal detail (web GoalDetail, opened from My Team in "manage" mode). */
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { toneOf } from '@/features/projects/logic';
import { Body, Buttons, Check, Facts, Heading, KV, LinkChips, ProgressLine, Wrap } from '@/features/projects/parts';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, DateField, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { actOnApproval, approvalStore } from '@/web/features/administration/data/approval-data';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import {
  addMilestone,
  GOAL_RATINGS,
  goalTone,
  logGoal,
  toggleMilestone,
  updateGoal,
  updateMetric,
  useGoals,
} from '@/web/features/performance/data/goals-data';
import { exportReportPdf } from '@/web/lib/export-utils';

function goalPdf(goal) {
  exportReportPdf({
    title: `Goal ${goal.id} — ${goal.title}`,
    subtitle: `${goal.level} · ${goal.owner} · ${goal.quarter ?? ''} · ${goal.start} → ${goal.due} · ${goal.status} · ${goal.progress} %`,
    columns: ['Item', 'Detail'],
    rows: [
      ['Description', goal.description],
      ['Category / priority', `${goal.category ?? '—'} · ${goal.priority ?? '—'}`],
      ['Target', goal.target],
      ['Success criteria', goal.successCriteria ?? '—'],
      ...(goal.metrics ?? []).map((m) => [
        `Metric: ${m.name}`,
        `${m.baseline} → target ${m.target} (${m.unit}) · current ${m.current || '—'} · weight ${m.weight} %`,
      ]),
      ['Evaluation parameters', (goal.evaluationParams ?? []).join(', ') || '—'],
      ...goal.milestones.map((m) => [`Milestone${m.done ? ' ✓' : ''}`, `${m.title} · ${m.due}`]),
      ['Links', (goal.links ?? []).map((l) => `${l.label}: ${l.url}`).join('; ') || '—'],
      ['Documents', goal.documents.join(', ') || '—'],
      ['Assigned by', goal.createdBy],
      ['Reviewer', goal.reviewer ?? '—'],
      ['Self rating', goal.selfRating ? `${goal.selfRating}/5 — ${goal.selfJustification ?? ''}` : '—'],
      ['Manager rating', goal.managerRating ? `${goal.managerRating}/5 · ${goal.rating}` : '—'],
      ['Manager remarks', goal.managerRemarks || '—'],
      ['HR remarks', goal.hrRemarks || '—'],
    ],
  });
}

/** 1–5 boxes filled up to the value; tappable only with `onPick`. */
function Pills({ value, onPick }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = (value ?? 0) >= n;
        return (
          <Pressable
            key={n}
            disabled={!onPick}
            onPress={() => onPick?.(n)}
            accessibilityLabel={`Rating ${n}`}
            accessibilityState={{ selected: on, disabled: !onPick }}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: on ? c.primary : c.border,
              backgroundColor: on ? c.primary : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ color: on ? c.primaryText : c.text, fontWeight: '700' }}>{n}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function GoalDetail({ goal, mode }) {
  const me = useCurrentUser();
  const [note, setNote] = useState(goal.managerRemarks);
  const [hrNote, setHrNote] = useState(goal.hrRemarks ?? '');
  const [just, setJust] = useState(goal.selfJustification ?? '');
  const [msTitle, setMsTitle] = useState('');
  const [msDue, setMsDue] = useState('');
  const isOwner = goal.ownerId === me.id;
  // Manage mode on your own goal must not let you approve, rate or close it yourself.
  const canManage = mode === 'manage' && !isOwner;
  const canTouch = isOwner || canManage;
  const parent = useGoals().find((g) => g.id === goal.alignedTo);
  const toast = (message) => Alert.alert('Goals', message);
  /** Keep the approval record (raised when the employee self-added the goal) in step with this decision. */
  const settleApproval = (decision) => {
    const rec = approvalStore
      .get()
      .find((r) => r.module === 'Goals' && r.reference === goal.id && r.status === 'Pending');
    if (rec)
      actOnApproval(rec.id, decision, me, decision === 'Approved' ? 'Approved from Goals' : note || 'Rejected from Goals');
  };
  const decide = (status) => {
    updateGoal(goal.id, { status, managerRemarks: note });
    logGoal(goal.id, me.name, status);
    settleApproval(status);
    pushAlert({
      empId: goal.ownerId,
      kind: 'review',
      to: '/emp/goals',
      title: `Goal ${status.toLowerCase()} — ${goal.title}`,
      body:
        status === 'Approved'
          ? `${me.name} approved the goal. Track progress on My Goals.`
          : `${me.name} rejected the goal.${note ? ` ${note}` : ''}`,
    });
    toast(`Goal ${status.toLowerCase()}`);
  };
  const progressLocked =
    !canTouch || ['Completed', 'Rejected', 'Pending Approval'].includes(goal.status);

  return (
    <Page>
      <Header title={goal.id} />
      <Card style={{ gap: 8 }}>
        <Heading style={{ fontSize: 17 }}>{goal.title}</Heading>
        <Muted style={{ fontSize: 12 }}>
          {goal.id} · {goal.level} goal · {goal.owner} · created by {goal.createdBy} ({goal.createdByRole})
          {goal.assignedOn ? ` on ${goal.assignedOn}` : ''}
          {goal.reviewer ? ` · reviewer ${goal.reviewer}` : ''}
        </Muted>
        <Wrap>
          <Badge label={goal.status} tone={toneOf(goalTone(goal.status))} />
          {goal.category ? <Badge label={goal.category} tone="muted" /> : null}
          {goal.priority ? <Badge label={goal.priority} tone="muted" /> : null}
          {goal.quarter ? <Badge label={goal.quarter} tone="muted" /> : null}
          <Muted style={{ fontSize: 12 }}>weight {goal.weight} %</Muted>
        </Wrap>
        {goal.description ? <Body>{goal.description}</Body> : null}
      </Card>
      <Facts
        items={[
          ['Start', goal.start],
          ['Due', goal.due],
          ['Target', goal.target],
          ['Aligned to', parent ? `${parent.id} · ${parent.title}` : '—'],
        ]}
      />
      {goal.successCriteria ? (
        <Card style={{ gap: 4 }}>
          <Heading>Success criteria</Heading>
          <Body>{goal.successCriteria}</Body>
        </Card>
      ) : null}

      <Card style={{ gap: 10 }}>
        <Field
          label="Progress (%)"
          keyboardType="number-pad"
          value={String(goal.progress)}
          editable={!progressLocked}
          onChangeText={(v) => updateGoal(goal.id, { progress: Math.min(100, Math.max(0, Number(v) || 0)) })}
        />
        <ProgressLine value={goal.progress} />
      </Card>

      {goal.metrics?.length ? (
        <Card style={{ gap: 12 }}>
          <Heading>Metrics</Heading>
          {goal.metrics.map((m) => (
            <View key={m.id} style={{ gap: 4 }}>
              <Body style={{ fontWeight: '700' }}>
                {m.name} ({m.unit})
              </Body>
              <Muted style={{ fontSize: 12 }}>
                Baseline {m.baseline || '—'} · Target {m.target} · Weight {m.weight} %
              </Muted>
              {canTouch ? (
                <Field
                  label="Current"
                  value={m.current}
                  onChangeText={(v) => updateMetric(goal.id, m.id, v)}
                  placeholder="update"
                />
              ) : (
                <Muted style={{ fontSize: 12 }}>Current {m.current || '—'}</Muted>
              )}
            </View>
          ))}
        </Card>
      ) : null}
      {goal.evaluationParams?.length ? (
        <Wrap>
          <Muted style={{ fontSize: 12 }}>Evidences:</Muted>
          {goal.evaluationParams.map((p) => (
            <Badge key={p} label={p} tone="muted" />
          ))}
        </Wrap>
      ) : null}

      <Card style={{ gap: 10 }}>
        <Heading>Milestones</Heading>
        {goal.milestones.map((m) => (
          <Check
            key={m.id}
            checked={m.done}
            strike
            disabled={!canTouch}
            label={m.title}
            hint={`Due ${m.due}`}
            onChange={() => {
              toggleMilestone(goal.id, m.id);
              logGoal(goal.id, me.name, `Milestone '${m.title}' ${m.done ? 'reopened' : 'completed'}`);
            }}
          />
        ))}
        {goal.milestones.length === 0 ? <Muted style={{ fontSize: 12 }}>No milestones yet.</Muted> : null}
        {canTouch ? (
          <>
            <Field label="New milestone" value={msTitle} onChangeText={setMsTitle} placeholder="New milestone" />
            <DateField label="Due" value={msDue} onChange={setMsDue} />
            <Button
              title="Add milestone"
              variant="outline"
              disabled={!msTitle.trim() || !msDue}
              onPress={() => {
                addMilestone(goal.id, msTitle.trim(), msDue);
                setMsTitle('');
                setMsDue('');
                toast('Milestone added');
              }}
            />
          </>
        ) : null}
      </Card>

      <LinkChips links={goal.links ?? []} files={goal.documents} />

      <Card style={{ gap: 10 }}>
        <Heading>Self rating</Heading>
        <Pills value={goal.selfRating} onPick={isOwner ? (n) => updateGoal(goal.id, { selfRating: n }) : undefined} />
        {isOwner ? (
          <Field
            label="Justification"
            value={just}
            placeholder="Justification"
            onChangeText={(v) => {
              setJust(v);
              updateGoal(goal.id, { selfJustification: v });
            }}
          />
        ) : (
          <Muted>{goal.selfJustification || '—'}</Muted>
        )}
        <Heading>Manager rating</Heading>
        <Pills
          value={goal.managerRating}
          onPick={canManage ? (n) => updateGoal(goal.id, { managerRating: n }) : undefined}
        />
        {canManage ? (
          <Select
            label="Rating"
            value={goal.rating}
            onChange={(v) => updateGoal(goal.id, { rating: v })}
            options={GOAL_RATINGS.map((r) => ({ value: r, label: r }))}
          />
        ) : (
          <Muted>{goal.managerRating ? `${goal.managerRating}/5 · ${goal.rating}` : 'Awaiting manager'}</Muted>
        )}
      </Card>

      {canManage ? (
        <Card style={{ gap: 10 }}>
          <Field label="Manager remarks (visible to the owner)" multiline value={note} onChangeText={setNote} />
          <Field label="HR remarks" multiline value={hrNote} onChangeText={setHrNote} />
          <Button
            title="Save remarks"
            variant="outline"
            onPress={() => {
              updateGoal(goal.id, { managerRemarks: note, hrRemarks: hrNote });
              logGoal(goal.id, me.name, 'Remarks updated');
              toast('Remarks saved');
            }}
          />
          {goal.ownerNotes ? <Muted style={{ fontSize: 12 }}>Owner&apos;s notes: “{goal.ownerNotes}”</Muted> : null}
        </Card>
      ) : (
        <Card>
          <KV
            items={[
              ['Manager remarks', goal.managerRemarks || '—'],
              ['HR remarks', goal.hrRemarks || '—'],
              ['My notes', goal.ownerNotes || '—'],
            ]}
          />
        </Card>
      )}
      {goal.history?.length ? (
        <View style={{ gap: 2 }}>
          {goal.history.map((h, i) => (
            <Muted key={i} style={{ fontSize: 12 }}>
              {h.at} · {h.by} — {h.action}
            </Muted>
          ))}
        </View>
      ) : null}

      <Button title="Goal PDF" variant="outline" onPress={() => goalPdf(goal)} />
      {canManage && goal.status === 'Pending Approval' ? (
        <Buttons>
          <Button key="reject" title="Reject" variant="outline" onPress={() => decide('Rejected')} />
          <Button key="approve" title="Approve" onPress={() => decide('Approved')} />
        </Buttons>
      ) : null}
      {canManage && (goal.status === 'Approved' || goal.status === 'In Progress') ? (
        <Button
          title="Mark complete"
          variant="outline"
          onPress={() => {
            updateGoal(goal.id, { status: 'Completed', progress: 100 });
            logGoal(goal.id, me.name, 'Marked complete');
            toast('Goal marked complete');
          }}
        />
      ) : null}
      {isOwner && goal.status === 'Approved' ? (
        <Button
          title="Start goal"
          variant="outline"
          onPress={() => {
            updateGoal(goal.id, { status: 'In Progress' });
            logGoal(goal.id, me.name, 'Started');
            toast('Goal started');
          }}
        />
      ) : null}
    </Page>
  );
}
