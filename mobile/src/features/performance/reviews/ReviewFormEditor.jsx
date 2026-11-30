// Detailed quarterly / annual review form (web ReviewForms.jsx ReviewFormEditor). The same form serves the
// self-appraisal (who = "self"), the manager rating ("manager") and HR calibration ("hr").
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { Badge, Select } from '@/ui/kit';
import { allUsers, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import { findEmployee } from '@/web/features/employees/data/employee-directory';
import { renderTemplate, templatesOf } from '@/web/features/organization/data/doc-master';
import { managerStore } from '@/web/features/organization/data/manager-data';
import {
  reviewTone,
  updateReview,
  useEvalParams,
  weightedRating,
} from '@/web/features/performance/data/performance-config';
import {
  Box,
  Buttons,
  FileChips,
  Label,
  notify,
  NumberField,
  opt,
  pickFiles,
  RatingRow,
  Stepper,
  Tags,
  ToneBadge,
  Txt,
} from '../parts';

const STEPS = ['Open', 'Self submitted', 'Manager reviewed', 'HR calibrated', 'Closed'];
const SELF_FIELDS = [
  ['achievements', 'Key achievements'],
  ['valueCreated', 'Value created (revenue / savings / client impact)'],
  ['justification', 'Justification for the ratings claimed *'],
  ['development', 'Development needs / training asks'],
];

/** An editable text field, or the saved text when this viewer cannot change it. */
function TextOrValue({ label, editable, value, onChange, ...props }) {
  if (editable) return <Field label={label} value={value} onChangeText={onChange} {...props} />;
  return (
    <View style={{ gap: 4 }}>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
      <Box>
        <Txt small>{value || '—'}</Txt>
      </Box>
    </View>
  );
}

export function ReviewFormEditor({ review, who }) {
  const me = useCurrentUser();
  const params = useEvalParams().filter((p) => p.active);
  const [r, setR] = useState(review);
  const editable =
    (who === 'self' && review.status === 'Open') ||
    (who === 'manager' && review.status === 'Self submitted') ||
    (who === 'hr' && review.status === 'Manager reviewed');
  const selfAvg = weightedRating(r.ratings, params, 'self');
  const mgrAvg = weightedRating(r.ratings, params, 'manager');
  const hrAvg = weightedRating(r.ratings, params, 'hr');
  const goalScore = (k) => {
    const g = r.goals.filter((x) => x[k]);
    const w = g.reduce((t, x) => t + x.weight, 0) || 1;
    return g.length ? +(g.reduce((t, x) => t + x[k] * x.weight, 0) / w).toFixed(2) : null;
  };
  // A parameter added to Master Data after the form was launched has no rating row yet — create it.
  const setRating = (pid, patch) =>
    setR({
      ...r,
      ratings: r.ratings.some((x) => x.paramId === pid)
        ? r.ratings.map((x) => (x.paramId === pid ? { ...x, ...patch } : x))
        : [
            ...r.ratings,
            { paramId: pid, self: null, manager: null, hr: null, selfNote: '', managerNote: '', ...patch },
          ],
    });
  const setGoal = (i, patch) => setR({ ...r, goals: r.goals.map((g, k) => (k === i ? { ...g, ...patch } : g)) });
  const setManager = (patch) => setR({ ...r, manager: { ...r.manager, ...patch } });
  const setHr = (patch) => setR({ ...r, hr: { ...r.hr, ...patch } });
  const save = (status) => {
    const d = new Date().toISOString().slice(0, 10);
    const next = {
      ...r,
      status: status ?? r.status,
      self: status === 'Self submitted' ? { ...r.self, submittedOn: d } : r.self,
      manager: status === 'Manager reviewed' ? { ...r.manager, reviewedOn: d, by: me.name } : r.manager,
      hr: status === 'HR calibrated' || status === 'Closed' ? { ...r.hr, closedOn: d, by: me.name } : r.hr,
    };
    updateReview(r.id, () => next);
    setR(next);
    notify(status ? `${status}` : 'Draft saved', r.kind);
    // Each hand-off notifies the next actor.
    const org = findEmployee(r.empId)?.orgId;
    const hr = allUsers()
      .filter((u) => (u.role === 'HR' || u.role === 'CHRO') && (!org || u.orgId === org))
      .map((u) => u.id);
    if (status === 'Self submitted') {
      const mgr = managerStore.get()[r.empId];
      if (mgr)
        pushAlert({
          empId: mgr,
          kind: 'review',
          to: '/emp/reviews',
          title: `${r.kind} to rate — ${r.employee}`,
          body: `${r.cycle}: self-appraisal submitted. Rate goals and parameters under Team Reviews.`,
        });
    }
    if (status === 'Manager reviewed')
      hr.forEach((id) =>
        pushAlert({
          empId: id,
          kind: 'review',
          to: '/org/performance',
          title: `${r.kind} ready for calibration — ${r.employee}`,
          body: `${r.cycle}: manager review done (${r.manager.recommendation}). Calibrate under Performance → Review Forms.`,
        }),
      );
    if (status === 'Closed')
      pushAlert({
        empId: r.empId,
        kind: 'review',
        to: '/emp/appraisals',
        title: `${r.kind} closed — ${r.cycle}`,
        body: `Final rating ${next.hr.calibratedRating ?? '—'}${next.hr.finalHikePct ? ` · ${next.hr.finalHikePct} % hike` : ''}. See Review history on My Appraisals.`,
      });
  };
  const missingSelf =
    who === 'self' &&
    (params.some((p) => (r.ratings.find((x) => x.paramId === p.id)?.self ?? null) === null) ||
      r.goals.some((g) => g.selfRating === null) ||
      !r.self.justification.trim());
  const missingManager =
    params.some((p) => (r.ratings.find((x) => x.paramId === p.id)?.manager ?? null) === null) ||
    !r.manager.recommendation;
  const selfEdit = who === 'self' && editable;
  const mgrEdit = who === 'manager' && editable;
  const hrEdit = who === 'hr' && editable;

  const print = () => {
    const t = templatesOf('Self-Appraisal Form')[0];
    if (!t) return notify('No Self-Appraisal Form template', r.kind);
    renderTemplate(
      t,
      {
        employee: r.employee,
        employee_name: r.employee,
        employee_id: r.empId,
        cycle: r.cycle,
        kind: r.kind,
        self_rating: String(selfAvg ?? ''),
        manager_rating: String(mgrAvg ?? ''),
        final_rating: String(r.hr.calibratedRating ?? ''),
        date: new Date().toLocaleDateString('en-IN'),
      },
      {
        columns: ['Parameter', 'Self', 'Manager', 'HR'],
        rows: params.map((p) => {
          const x = r.ratings.find((y) => y.paramId === p.id);
          return [p.name, x?.self ?? '—', x?.manager ?? '—', x?.hr ?? '—'];
        }),
      },
    );
  };

  return (
    <>
      <Stepper
        steps={STEPS}
        active={STEPS.indexOf(r.status)}
        title={`${r.kind} · ${r.cycle}`}
        badge={<ToneBadge label={r.status} cls={reviewTone(r.status)} />}
      />

      <Card>
        <Txt bold>
          1 · Goals {r.kind === 'Quarterly review' ? 'for the quarter' : 'for the year'} — self rating & manager rating
        </Txt>
        {r.goals.map((g, i) => (
          <Box key={i}>
            <Tags style={{ justifyContent: 'space-between' }}>
              <Txt bold style={{ flexShrink: 1 }}>
                {g.title}
              </Txt>
              <Badge label={`${g.weight} %`} tone="muted" />
            </Tags>
            <Muted style={{ fontSize: 12 }}>Target: {g.target}</Muted>
            <TextOrValue
              label="Achieved"
              editable={selfEdit}
              value={g.achieved}
              onChange={(v) => setGoal(i, { achieved: v })}
            />
            <RatingRow
              title="Self"
              value={g.selfRating}
              onChange={selfEdit ? (n) => setGoal(i, { selfRating: n }) : undefined}
            />
            <RatingRow
              title="Manager"
              value={g.managerRating}
              onChange={mgrEdit ? (n) => setGoal(i, { managerRating: n }) : undefined}
            />
          </Box>
        ))}
        <Muted style={{ fontSize: 12 }}>
          Weighted goal score — self {goalScore('selfRating') ?? '—'} · manager {goalScore('managerRating') ?? '—'}
        </Muted>
      </Card>

      <Card>
        <Txt bold>2 · Evaluation parameters (from Master Data)</Txt>
        <Muted style={{ fontSize: 12 }}>{params.map((p) => p.name).join(', ')}</Muted>
        {params.map((p) => {
          const x = r.ratings.find((y) => y.paramId === p.id) ?? {
            paramId: p.id,
            self: null,
            manager: null,
            hr: null,
            selfNote: '',
            managerNote: '',
          };
          return (
            <Box key={p.id}>
              <Txt bold>
                {p.name} <Muted>· {p.weight} %</Muted>
              </Txt>
              <Muted style={{ fontSize: 12 }}>{p.description}</Muted>
              <RatingRow
                title="Self"
                value={x.self}
                onChange={selfEdit ? (n) => setRating(p.id, { self: n }) : undefined}
              />
              <TextOrValue
                label="Justification / evidence"
                placeholder="Why this rating"
                editable={selfEdit}
                value={x.selfNote}
                onChange={(v) => setRating(p.id, { selfNote: v })}
              />
              <RatingRow
                title="Manager"
                value={x.manager}
                onChange={mgrEdit ? (n) => setRating(p.id, { manager: n }) : undefined}
              />
              <TextOrValue
                label="Manager note"
                editable={mgrEdit}
                value={x.managerNote}
                onChange={(v) => setRating(p.id, { managerNote: v })}
              />
              <RatingRow title="HR" value={x.hr} onChange={hrEdit ? (n) => setRating(p.id, { hr: n }) : undefined} />
            </Box>
          );
        })}
        <Txt bold>
          Weighted rating — self {selfAvg ?? '—'} · manager {mgrAvg ?? '—'} · HR {hrAvg ?? '—'}
        </Txt>
      </Card>

      <Card>
        <Txt bold>3 · Self-appraisal{r.self.submittedOn ? <Muted> · submitted {r.self.submittedOn}</Muted> : null}</Txt>
        {SELF_FIELDS.map(([k, label]) => (
          <TextOrValue
            key={k}
            label={label}
            multiline
            editable={selfEdit}
            value={r.self[k]}
            onChange={(v) => setR({ ...r, self: { ...r.self, [k]: v } })}
          />
        ))}
        <Label>Evidence</Label>
        <FileChips files={r.self.evidence} />
        {selfEdit ? (
          <Button
            title="Upload"
            variant="outline"
            onPress={async () => {
              const names = await pickFiles(true);
              if (names.length)
                setR((prev) => ({
                  ...prev,
                  self: { ...prev.self, evidence: [...prev.self.evidence, ...names] },
                }));
            }}
          />
        ) : null}
      </Card>

      {who !== 'self' || r.status !== 'Open' ? (
        <Card>
          <Txt bold>
            4 · Manager review
            {r.manager.reviewedOn ? (
              <Muted>
                {' '}
                · {r.manager.by} on {r.manager.reviewedOn}
              </Muted>
            ) : null}
          </Txt>
          <TextOrValue
            label="Comments"
            multiline
            editable={mgrEdit}
            value={r.manager.comments}
            onChange={(v) => setManager({ comments: v })}
          />
          {mgrEdit ? (
            <Select
              label="Recommendation"
              placeholder="—"
              value={r.manager.recommendation}
              onChange={(v) => setManager({ recommendation: v })}
              options={opt(['Exceeds', 'Meets', 'Below'])}
            />
          ) : (
            <Txt>Recommendation: {r.manager.recommendation || '—'}</Txt>
          )}
          {r.kind === 'Annual appraisal' ? (
            <>
              {mgrEdit ? (
                <NumberField
                  label="Hike %"
                  value={r.manager.hikePct}
                  onChange={(v) => setManager({ hikePct: v === null ? null : Math.max(0, v) })}
                />
              ) : (
                <Txt>Hike %: {r.manager.hikePct ?? '—'}</Txt>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Switch
                  accessibilityLabel="Promotion"
                  disabled={!mgrEdit}
                  value={Boolean(r.manager.promotion)}
                  onValueChange={(v) => setManager({ promotion: v })}
                />
                <Txt>Promotion</Txt>
              </View>
            </>
          ) : null}
        </Card>
      ) : null}

      {who === 'hr' || r.status === 'HR calibrated' || r.status === 'Closed' ? (
        <Card>
          <Txt bold>
            5 · HR calibration
            {r.hr.closedOn ? (
              <Muted>
                {' '}
                · {r.hr.by} on {r.hr.closedOn}
              </Muted>
            ) : null}
          </Txt>
          <TextOrValue
            label="Calibration note"
            multiline
            editable={hrEdit}
            value={r.hr.comments}
            onChange={(v) => setHr({ comments: v })}
          />
          {hrEdit ? (
            <NumberField
              label="Final rating"
              value={r.hr.calibratedRating}
              onChange={(v) => setHr({ calibratedRating: v })}
              placeholder={String(hrAvg ?? mgrAvg ?? '')}
            />
          ) : (
            <Txt>Final rating: {r.hr.calibratedRating ?? '—'}</Txt>
          )}
          {r.kind === 'Annual appraisal' ? (
            hrEdit ? (
              <NumberField
                label="Final hike %"
                value={r.hr.finalHikePct}
                onChange={(v) => setHr({ finalHikePct: v === null ? null : Math.max(0, v) })}
              />
            ) : (
              <Txt>Final hike %: {r.hr.finalHikePct ?? '—'}</Txt>
            )
          ) : null}
        </Card>
      ) : null}

      <Buttons>
        {editable ? <Button title="Save draft" variant="outline" onPress={() => save()} /> : null}
        <Button title="Print form" variant="outline" onPress={print} />
      </Buttons>
      {selfEdit ? (
        <Button title="Submit self-appraisal" disabled={missingSelf} onPress={() => save('Self submitted')} />
      ) : null}
      {mgrEdit ? (
        <Button title="Submit manager review" disabled={missingManager} onPress={() => save('Manager reviewed')} />
      ) : null}
      {hrEdit ? (
        <Button
          title="Calibrate & close"
          disabled={!(r.hr.calibratedRating && r.hr.calibratedRating >= 1 && r.hr.calibratedRating <= 5)}
          onPress={() => save('Closed')}
        />
      ) : null}
      {missingSelf && editable ? (
        <ErrorText>Rate every goal and parameter and enter your justification.</ErrorText>
      ) : null}
    </>
  );
}
