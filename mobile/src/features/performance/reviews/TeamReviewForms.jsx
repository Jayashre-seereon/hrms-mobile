// Manager view of the detailed review forms for direct reports (web TeamReviewForms + LaunchReviewDialog).
import { useState } from 'react';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { ItemCard, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useGoals } from '@/web/features/performance/data/goals-data';
import {
  newReview,
  reviewTone,
  useEvalParams,
  useReviews,
  weightedRating,
} from '@/web/features/performance/data/performance-config';
import { Heading, notify, ToneBadge } from '../parts';
import { useScopedEmployees } from '../people';

/** HR / manager: launch a review cycle for one employee, pulling their approved goals. */
export function LaunchReviewSheet({ visible, onClose, defaultEmpId, employeeIds }) {
  const params = useEvalParams();
  const goals = useGoals();
  const me = useCurrentUser();
  // Active company only and never yourself.
  const emps = useScopedEmployees().filter((e) => e.id !== me.id && (!employeeIds || employeeIds.includes(e.id)));
  const [empId, setEmpId] = useState(defaultEmpId ?? '');
  const [kind, setKind] = useState('Quarterly review');
  const [cycle, setCycle] = useState('Q3 FY27 (Oct–Dec 2026)');
  const [period, setPeriod] = useState('2026-Q3');
  const emp = emps.find((e) => e.id === empId);
  const existingForms = useReviews();
  const duplicate = existingForms.some((r) => r.empId === empId && r.kind === kind && r.period === period.trim());
  const empGoals = goals.filter((g) => g.ownerId === empId && g.status !== 'Rejected');
  const launch = () => {
    newReview(
      empId,
      emp.name,
      kind,
      cycle,
      period,
      empGoals.map((g) => ({
        title: g.title,
        target: g.target,
        achieved: '',
        selfRating: null,
        managerRating: null,
        weight: g.weight || Math.round(100 / Math.max(empGoals.length, 1)),
      })),
      params,
    );
    notify(`${kind} launched for ${emp.name}`, 'Launch review form');
    onClose();
  };
  return (
    <Sheet
      visible={visible}
      title="Launch review form"
      hint={`Creates the detailed form with the employee's goals and the ${params.filter((p) => p.active).length} evaluation parameters from Master Data. The employee fills the self-appraisal first.`}
      action="Launch"
      disabled={!emp || !cycle.trim() || !period.trim() || duplicate}
      onAction={launch}
      onClose={onClose}>
      <Select
        label="Employee"
        placeholder="Choose"
        value={empId}
        onChange={setEmpId}
        options={emps.map((e) => ({ value: e.id, label: `${e.name} · ${e.dept}` }))}
      />
      <Select
        label="Kind"
        value={kind}
        onChange={(v) => {
          setKind(v);
          if (v === 'Annual appraisal') {
            setCycle('Annual FY 2026-27');
            setPeriod('FY27');
          }
        }}
        options={[
          { value: 'Quarterly review', label: 'Quarterly review (goals)' },
          { value: 'Annual appraisal', label: 'Annual appraisal' },
        ]}
      />
      <Field label="Period code" value={period} onChangeText={setPeriod} />
      <Field label="Cycle label" value={cycle} onChangeText={setCycle} />
      {duplicate ? <ErrorText>A {kind.toLowerCase()} for this employee and period already exists.</ErrorText> : null}
      <Muted style={{ fontSize: 12 }}>
        {empGoals.length} goal(s) will be pulled in
        {empGoals.length === 0 ? ' — the form will still open; goals can be added from My Goals' : ''}.
      </Muted>
    </Sheet>
  );
}

export function TeamReviewForms({ teamIds, onOpen }) {
  const rows = useReviews().filter((r) => teamIds.includes(r.empId));
  const params = useEvalParams();
  const [launch, setLaunch] = useState(false);
  return (
    <>
      <Heading title="Detailed review forms — quarterly goals & annual appraisal" icon="documents-outline" />
      <Button title="Launch for a report" variant="outline" onPress={() => setLaunch(true)} />
      {rows.length === 0 ? (
        <Card>
          <Muted style={{ textAlign: 'center' }}>No forms for your team yet.</Muted>
        </Card>
      ) : null}
      {rows.map((r) => (
        <ItemCard
          key={r.id}
          title={r.employee}
          badge={<ToneBadge label={r.status} cls={reviewTone(r.status)} />}
          lines={[
            `${r.kind} · ${r.cycle}`,
            `Self ${weightedRating(r.ratings, params, 'self') ?? '—'} · Your rating ${weightedRating(r.ratings, params, 'manager') ?? '—'}`,
          ]}>
          <Button
            title={r.status === 'Self submitted' ? 'Rate now' : 'Open'}
            variant={r.status === 'Self submitted' ? 'primary' : 'outline'}
            onPress={() => onOpen(r)}
          />
        </ItemCard>
      ))}
      <LaunchReviewSheet visible={launch} onClose={() => setLaunch(false)} employeeIds={teamIds} />
    </>
  );
}
