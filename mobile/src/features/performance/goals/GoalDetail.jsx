// Goal detail (web GoalPieces GoalDetail): progress, metrics, milestones, ratings, remarks and decisions.
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Progress } from '@/ui/dashboard';
import { Badge, DateField, Select } from '@/ui/kit';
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
import {
  Box,
  Buttons,
  CheckRow,
  History,
  InfoGrid,
  KV,
  Label,
  LinkRow,
  notify,
  opt,
  RatingRow,
  Tags,
  ToneBadge,
  Txt,
} from '../parts';

const isWebUrl = (u) => /^https?:\/\/[^\s]+$/i.test(String(u).trim());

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
  const parent = useGoals().find((g) => g.id === goal.alignedTo);
  /** Keeps the approval-engine record (raised when the employee self-added the goal) in step with the decision. */
  const settleApproval = (decision) => {
    const rec = approvalStore
      .get()
      .find((r) => r.module === 'Goals' && r.reference === goal.id && r.status === 'Pending');
    if (rec)
      actOnApproval(
        rec.id,
        decision,
        me,
        decision === 'Approved' ? 'Approved from Goals' : note || 'Rejected from Goals',
      );
  };
  const saveJustification = () => updateGoal(goal.id, { selfJustification: just });
  const pdf = () =>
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
  const editable = isOwner || canManage;
  const progressLocked =
    !editable || goal.status === 'Completed' || goal.status === 'Rejected' || goal.status === 'Pending Approval';

  return (
    <>
      <Card>
        <Txt bold style={{ fontSize: 17 }}>
          {goal.title}
        </Txt>
        <Muted style={{ fontSize: 12.5 }}>
          {goal.id} · {goal.level} goal · {goal.owner} · created by {goal.createdBy} ({goal.createdByRole})
          {goal.assignedOn ? ` on ${goal.assignedOn}` : ''}
          {goal.reviewer ? ` · reviewer ${goal.reviewer}` : ''}
        </Muted>
        <Tags>
          <ToneBadge label={goal.status} cls={goalTone(goal.status)} />
          {goal.category ? <Badge label={goal.category} tone="muted" /> : null}
          {goal.priority ? <Badge label={goal.priority} tone="muted" /> : null}
          {goal.quarter ? <Badge label={goal.quarter} tone="muted" /> : null}
          <Muted style={{ marginLeft: 'auto', fontSize: 12 }}>weight {goal.weight} %</Muted>
        </Tags>
        {goal.description ? <Txt>{goal.description}</Txt> : null}
        <InfoGrid
          items={[
            ['Start', goal.start],
            ['Due', goal.due],
            ['Target', goal.target],
            ['Aligned to', parent ? `${parent.id} · ${parent.title}` : '—'],
          ]}
        />
        {goal.successCriteria ? (
          <Box tone="muted">
            <Label>Success criteria</Label>
            <Txt>{goal.successCriteria}</Txt>
          </Box>
        ) : null}
      </Card>

      <Card>
        <Label>Progress</Label>
        <Field
          label="Progress (%)"
          keyboardType="number-pad"
          editable={!progressLocked}
          value={String(goal.progress)}
          onChangeText={(v) => updateGoal(goal.id, { progress: Math.min(100, Math.max(0, Number(v) || 0)) })}
        />
        <Progress value={goal.progress / 100} />
        <Txt bold style={{ textAlign: 'right' }}>
          {goal.progress}%
        </Txt>
      </Card>

      {(goal.metrics?.length ?? 0) > 0 ? (
        <Card>
          <Label>Metrics</Label>
          {goal.metrics.map((m) => (
            <Box key={m.id}>
              <Txt bold>
                {m.name} <Muted>({m.unit})</Muted>
              </Txt>
              <Muted style={{ fontSize: 12.5 }}>
                Baseline {m.baseline || '—'} · Target {m.target} · Weight {m.weight} %
              </Muted>
              {editable ? (
                <Field
                  label="Current"
                  value={m.current}
                  onChangeText={(v) => updateMetric(goal.id, m.id, v)}
                  placeholder="update"
                />
              ) : (
                <Txt>Current {m.current || '—'}</Txt>
              )}
            </Box>
          ))}
        </Card>
      ) : null}
      {(goal.evaluationParams?.length ?? 0) > 0 ? (
        <Tags>
          <Muted style={{ fontSize: 12 }}>Evidences:</Muted>
          {goal.evaluationParams.map((p) => (
            <Badge key={p} label={p} tone="muted" />
          ))}
        </Tags>
      ) : null}

      <Card>
        <Label>Milestones</Label>
        {goal.milestones.map((m) => (
          <Box key={m.id}>
            <CheckRow
              checked={m.done}
              disabled={!editable}
              label={m.title}
              onPress={() => {
                toggleMilestone(goal.id, m.id);
                logGoal(goal.id, me.name, `Milestone '${m.title}' ${m.done ? 'reopened' : 'completed'}`);
              }}>
              <Txt strike={m.done}>{m.title}</Txt>
              <Muted style={{ fontSize: 12 }}>Due {m.due}</Muted>
            </CheckRow>
          </Box>
        ))}
        {goal.milestones.length === 0 ? <Muted style={{ fontSize: 12 }}>No milestones yet.</Muted> : null}
        {editable ? (
          <View style={{ gap: 8 }}>
            <Field label="New milestone" value={msTitle} onChangeText={setMsTitle} placeholder="New milestone" />
            <DateField label="Milestone due" value={msDue} onChange={setMsDue} />
            <Button
              title="Add milestone"
              variant="outline"
              disabled={!msTitle.trim() || !msDue}
              onPress={() => {
                addMilestone(goal.id, msTitle.trim(), msDue);
                setMsTitle('');
                setMsDue('');
                notify('Milestone added', 'My Goals');
              }}
            />
          </View>
        ) : null}
      </Card>

      {(goal.links?.length ?? 0) > 0 || goal.documents.length > 0 ? (
        <Card>
          {(goal.links?.length ?? 0) > 0 ? (
            <View style={{ gap: 4 }}>
              <Label>Links</Label>
              {goal.links.map((l) => (
                <LinkRow key={l.url} label={l.label} url={isWebUrl(l.url) ? l.url : null} />
              ))}
            </View>
          ) : null}
          {goal.documents.length > 0 ? (
            <View style={{ gap: 4 }}>
              <Label>Documents</Label>
              {goal.documents.map((d) => (
                <Muted key={d}>{d}</Muted>
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <RatingRow
          title="Self rating"
          value={goal.selfRating}
          onChange={isOwner ? (n) => updateGoal(goal.id, { selfRating: n }) : undefined}
        />
        {isOwner ? (
          <Field
            label="Justification"
            placeholder="Justification"
            value={just}
            onChangeText={setJust}
            onBlur={saveJustification}
            onEndEditing={saveJustification}
          />
        ) : (
          <Muted>{goal.selfJustification || '—'}</Muted>
        )}
        <RatingRow
          title="Manager rating"
          value={goal.managerRating}
          onChange={canManage ? (n) => updateGoal(goal.id, { managerRating: n }) : undefined}
        />
        {canManage ? (
          <Select
            label="Rating"
            value={goal.rating}
            onChange={(v) => updateGoal(goal.id, { rating: v })}
            options={opt(GOAL_RATINGS)}
          />
        ) : (
          <Muted>{goal.managerRating ? `${goal.managerRating}/5 · ${goal.rating}` : 'Awaiting manager'}</Muted>
        )}
      </Card>

      <Card>
        {canManage ? (
          <>
            <Field label="Manager remarks (visible to the owner)" multiline value={note} onChangeText={setNote} />
            <Field label="HR remarks" multiline value={hrNote} onChangeText={setHrNote} />
            <Button
              title="Save remarks"
              variant="outline"
              onPress={() => {
                updateGoal(goal.id, { managerRemarks: note, hrRemarks: hrNote });
                logGoal(goal.id, me.name, 'Remarks updated');
                notify('Remarks saved', 'My Goals');
              }}
            />
            {goal.ownerNotes ? <Muted style={{ fontSize: 12 }}>Owner&apos;s notes: “{goal.ownerNotes}”</Muted> : null}
          </>
        ) : (
          <KV
            items={[
              ['Manager remarks', goal.managerRemarks || '—'],
              ['HR remarks', goal.hrRemarks || '—'],
              ['My notes', goal.ownerNotes || '—'],
            ]}
          />
        )}
        <History items={goal.history} />
      </Card>

      <Buttons>
        <Button title="Goal PDF" variant="outline" onPress={pdf} />
        {canManage && goal.status === 'Pending Approval' ? (
          <Button
            title="Reject"
            variant="danger"
            onPress={() => {
              updateGoal(goal.id, { status: 'Rejected', managerRemarks: note });
              logGoal(goal.id, me.name, 'Rejected');
              settleApproval('Rejected');
              pushAlert({
                empId: goal.ownerId,
                kind: 'review',
                to: '/emp/goals',
                title: `Goal rejected — ${goal.title}`,
                body: `${me.name} rejected the goal.${note ? ` ${note}` : ''}`,
              });
              notify('Goal rejected', 'My Goals');
            }}
          />
        ) : null}
        {canManage && goal.status === 'Pending Approval' ? (
          <Button
            title="Approve"
            onPress={() => {
              updateGoal(goal.id, { status: 'Approved', managerRemarks: note });
              logGoal(goal.id, me.name, 'Approved');
              settleApproval('Approved');
              pushAlert({
                empId: goal.ownerId,
                kind: 'review',
                to: '/emp/goals',
                title: `Goal approved — ${goal.title}`,
                body: `${me.name} approved the goal. Track progress on My Goals.`,
              });
              notify('Goal approved', 'My Goals');
            }}
          />
        ) : null}
        {canManage && (goal.status === 'Approved' || goal.status === 'In Progress') ? (
          <Button
            title="Mark complete"
            variant="outline"
            onPress={() => {
              updateGoal(goal.id, { status: 'Completed', progress: 100 });
              logGoal(goal.id, me.name, 'Marked complete');
              notify('Goal marked complete', 'My Goals');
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
              notify('Goal started', 'My Goals');
            }}
          />
        ) : null}
      </Buttons>
    </>
  );
}
