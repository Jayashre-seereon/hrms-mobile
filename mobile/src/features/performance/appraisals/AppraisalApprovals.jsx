// Approval queue of self-appraisals (web SelfAppraisal.jsx AppraisalApprovals): Manager / HR / Unit Head.
import { useState } from 'react';
import { Button, Card, Field, Muted } from '@/ui/components';
import { ItemCard, Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useSalaryStructures } from '@/web/features/payroll/data/salary-engine';
import { decideAppraisal, unitHeadsFor, useSelfAppraisals } from '@/web/features/performance/data/self-appraisal';
import { Buttons, Heading, Label, notify, NumberField, Pills } from '../parts';
import { useScopedIds } from '../people';
import { SelfAppraisalDetail } from './SelfAppraisalDetail';

/** Who may act at each approval step. The Manager step is scoped to the manager's own team by the caller. */
const STEP_ROLES = {
  Manager: ['SuperAdmin', 'Admin', 'CEO', 'COO', 'CTO', 'CHRO', 'HR', 'HOD', 'Manager'],
  HR: ['SuperAdmin', 'Admin', 'CEO', 'CHRO', 'HR'],
  'Unit Head': ['SuperAdmin', 'Admin', 'CEO', 'COO', 'CFO', 'CTO', 'CHRO', 'HOD'],
};

/** The appraisals waiting at a step that this person may see. */
export function useApprovalRows(step, filter) {
  const me = useCurrentUser();
  const all = useSelfAppraisals();
  const scoped = useScopedIds();
  const stage = step === 'Manager' ? 'Manager Review' : step === 'HR' ? 'HR Review' : 'Unit Head Review';
  // Active company only, never your own appraisal, and at the Unit Head step an HOD sees only those routed to them.
  const rows = all.filter(
    (a) =>
      a.stage === stage &&
      a.empId !== me.id &&
      (step === 'Manager' || scoped.has(a.empId)) &&
      (!filter || filter(a)) &&
      (step !== 'Unit Head' || me.role !== 'HOD' || unitHeadsFor(a.empId).some((u) => u.id === me.id)),
  );
  return { rows, mayAct: STEP_ROLES[step].includes(me.role) };
}

export function AppraisalApprovals({ step, filter, onReview }) {
  const { rows, mayAct } = useApprovalRows(step, filter);
  if (!mayAct) return null;
  return (
    <>
      <Heading title={`Self-appraisals awaiting ${step} approval (${rows.length})`} icon="clipboard-outline" />
      {rows.length === 0 ? (
        <Card>
          <Muted style={{ textAlign: 'center' }}>Nothing waiting at the {step} step.</Muted>
        </Card>
      ) : null}
      {rows.map((a) => (
        <ItemCard
          key={a.id}
          title={a.employee}
          lines={[
            `${a.designation} · ${a.dept}`,
            `Purpose: ${a.purpose}`,
            `Cycle: ${a.quarter}`,
            `Asked for: ${a.value.expectedGrade} · ${a.value.expectedHikePct ?? '—'} %`,
            `Submitted: ${a.submittedOn ?? '—'}`,
            `Previous steps: ${a.approvals.map((x) => `${x.step} ✓`).join(' · ') || '—'}`,
          ]}>
          <Button title="Review" onPress={() => onReview(a)} />
        </ItemCard>
      ))}
    </>
  );
}

/** The decision dialog: the record, then comments, rating, recommendation and Approve / Send back / Reject. */
export function AppraisalDecision({ step, appraisal: open, onDone }) {
  const me = useCurrentUser();
  const last = open.approvals.slice(-1)[0];
  const [comments, setComments] = useState('');
  const [rating, setRating] = useState(null);
  const [hike, setHike] = useState(last?.recommendedHikePct ?? open.value.expectedHikePct);
  const [grade, setGrade] = useState(last?.recommendedGrade ?? open.value.expectedGrade);
  const structures = useSalaryStructures().filter((s) => s.active);
  const decide = (d) => {
    const r = decideAppraisal(
      open.id,
      step,
      d,
      { rating, comments, recommendedHikePct: hike, recommendedGrade: grade || open.value.expectedGrade },
      me,
    );
    notify(r.message, `${step} review`);
    if (r.ok) onDone();
  };
  return (
    <>
      <Muted>Approve to move to the next step, send back for revision, or reject.</Muted>
      <SelfAppraisalDetail a={open} />
      <Card>
        <Field
          label="Your comments *"
          multiline
          value={comments}
          onChangeText={setComments}
          placeholder="Assessment of the goals, ratings and value claimed"
        />
        <Label>Your rating</Label>
        <Pills label="Your rating" value={rating} onChange={setRating} />
        <Select
          label="Recommended grade"
          value={grade}
          onChange={setGrade}
          options={structures.map((s) => ({ value: s.grade, label: s.grade }))}
        />
        <NumberField label="Recommended hike %" value={hike} onChange={setHike} />
      </Card>
      <Buttons>
        <Button title="Send back" variant="outline" disabled={!comments.trim()} onPress={() => decide('Sent back')} />
        <Button title="Reject" variant="danger" disabled={!comments.trim()} onPress={() => decide('Rejected')} />
      </Buttons>
      <Button
        title={`Approve ${step === 'Unit Head' ? '(final)' : '→ next step'}`}
        disabled={!comments.trim()}
        onPress={() => decide('Approved')}
      />
    </>
  );
}
