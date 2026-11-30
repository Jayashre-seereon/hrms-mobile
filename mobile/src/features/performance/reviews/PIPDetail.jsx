// Performance improvement plan (web PIPTab.jsx PIPDetail). mode "self": read and acknowledge; mode "hr": run it.
import { useState } from 'react';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, DateField } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import { ackPIP, addPIPReview, pipTone, updatePIP } from '@/web/features/performance/data/pip-data';
import { exportReportPdf } from '@/web/lib/export-utils';
import { Box, Buttons, CheckRow, History, KV, Label, notify, Tags, ToneBadge, Txt } from '../parts';

export function PIPDetail({ pip, mode }) {
  const me = useCurrentUser();
  const [mgr, setMgr] = useState(pip.managerRemarks);
  const [hr, setHr] = useState(pip.hrRemarks);
  const [evalText, setEvalText] = useState(pip.finalEvaluation);
  const [note, setNote] = useState('');
  // Checkpoint notes are logged against a date (default: the latest scheduled checkpoint not yet reviewed, else today).
  const [noteDate, setNoteDate] = useState(() => {
    const t = new Date().toISOString().slice(0, 10);
    const due = (pip.checkpoints ?? []).filter((c) => c <= t && !pip.reviews.some((r) => r.date === c));
    return due[due.length - 1] ?? t;
  });
  const [ack, setAck] = useState('');
  const say = (message) => notify(message, 'Improvement plan');
  const pdf = () =>
    exportReportPdf({
      title: `Performance Improvement Plan ${pip.id}`,
      subtitle: `${pip.employee} (${pip.empId}) · ${pip.start} → ${pip.end} · raised by ${pip.raisedBy} · ${pip.status}`,
      columns: ['Item', 'Detail'],
      rows: [
        ['Reason', `${pip.reasonCategory ?? ''} — ${pip.reason}`],
        ['Detailed reason', pip.detailedReason ?? '—'],
        ['Evidence', pip.evidence ?? '—'],
        ['Prior actions', pip.priorActions ?? '—'],
        [
          'Timeline',
          `${pip.start} → ${pip.end}${pip.timeRange ? ` · ${pip.timeRange.startTime}–${pip.timeRange.endTime}` : ''} · ${pip.cadence ?? ''} checkpoints: ${(pip.checkpoints ?? []).join(', ')}`,
        ],
        [
          'Concerned persons',
          [
            pip.concerned?.manager && `Manager ${pip.concerned.manager.name}`,
            pip.concerned?.hrPartner && `HR ${pip.concerned.hrPartner.name}`,
            pip.concerned?.mentor && `Mentor ${pip.concerned.mentor.name}`,
            ...(pip.concerned?.others ?? []).map((o) => o.name),
          ]
            .filter(Boolean)
            .join('; '),
        ],
        ['Goals', (pip.goals ?? []).map((g) => `${g.title} (${g.status}, ${g.progress} %)`).join('; ') || '—'],
        ['Tasks', (pip.tasks ?? []).join('; ') || '—'],
        ...pip.objectives.map((o) => [
          `Objective${o.done ? ' ✓' : ''}`,
          `${o.objective} — measure: ${o.measure}${o.targetDate ? ` by ${o.targetDate}` : ''}`,
        ]),
        ['Support', (pip.support ?? []).join(', ') || '—'],
        ['Expected outcome', pip.expectedOutcome ?? '—'],
        ['Consequences', pip.consequences ?? '—'],
        ...pip.reviews.map((r) => [`Checkpoint ${r.date}`, `${r.by}: ${r.notes}`]),
        ['Manager remarks', pip.managerRemarks || '—'],
        ['HR remarks', pip.hrRemarks || '—'],
        ['Final evaluation', pip.finalEvaluation || '—'],
        [
          'Employee acknowledgement',
          pip.employeeAck ? `${pip.employeeAck.on} — ${pip.employeeAck.comment}` : 'Pending',
        ],
      ],
    });
  const entry = (action) => [
    ...(pip.history ?? []),
    { at: new Date().toISOString().slice(0, 10), by: me.name, action },
  ];
  const close = (status, action, alert, done) => {
    updatePIP(pip.id, {
      status,
      managerRemarks: mgr,
      hrRemarks: hr,
      finalEvaluation: evalText.trim(),
      history: entry(action),
    });
    pushAlert({ empId: pip.empId, kind: 'review', to: '/emp/appraisals', ...alert });
    say(done);
  };
  const objectivesLocked =
    mode === 'self' || pip.status === 'Successful' || pip.status === 'Failed' || pip.status === 'Archived';
  const manage = mode === 'hr' && pip.empId !== me.id;
  const open = pip.status === 'Draft' || pip.status === 'Active' || pip.status === 'Under Review';

  return (
    <>
      <Card>
        <Txt bold style={{ fontSize: 17 }}>
          {pip.employee} · {pip.id}
        </Txt>
        <Muted style={{ fontSize: 12.5 }}>
          {pip.designation ? `${pip.designation} · ${pip.department} · ` : ''}
          {pip.start} → {pip.end}
          {pip.timeRange ? ` · ${pip.timeRange.startTime}–${pip.timeRange.endTime}` : ''} · raised by {pip.raisedBy}
          {pip.createdOn ? ` on ${pip.createdOn}` : ''}
        </Muted>
        <Tags>
          <ToneBadge label={pip.status} cls={pipTone(pip.status)} />
          {pip.reasonCategory ? <Badge label={pip.reasonCategory} tone="muted" /> : null}
          {pip.cadence ? <Badge label={`${pip.cadence} checkpoints`} tone="muted" /> : null}
          <Badge
            label={`${pip.objectives.filter((o) => o.done).length}/${pip.objectives.length} objectives met`}
            tone="muted"
          />
          {pip.employeeAck ? (
            <Badge label={`Acknowledged ${pip.employeeAck.on}`} tone="success" />
          ) : (
            <Badge label="Acknowledgement pending" tone="muted" />
          )}
        </Tags>
      </Card>

      <Card>
        <Label>Why this PIP</Label>
        <Txt bold>{pip.reason}</Txt>
        {pip.detailedReason ? <Txt>{pip.detailedReason}</Txt> : null}
        <KV
          items={[
            ['Evidence', pip.evidence ?? '—'],
            ['Prior actions taken', pip.priorActions ?? '—'],
            ['Expected outcome', pip.expectedOutcome ?? '—'],
            ['Consequences', pip.consequences ?? '—'],
          ]}
        />
      </Card>

      <Card>
        <Label>Concerned persons</Label>
        <KV
          items={[
            [
              'Reporting manager',
              pip.concerned?.manager ? `${pip.concerned.manager.name} · ${pip.concerned.manager.role}` : pip.raisedBy,
            ],
            [
              'HR partner',
              pip.concerned?.hrPartner ? `${pip.concerned.hrPartner.name} · ${pip.concerned.hrPartner.role}` : '—',
            ],
            [
              'Mentor / buddy',
              pip.concerned?.mentor ? `${pip.concerned.mentor.name} · ${pip.concerned.mentor.role}` : '—',
            ],
            ['Others', (pip.concerned?.others ?? []).map((o) => o.name).join(', ') || '—'],
          ]}
        />
      </Card>

      <Card>
        <Label>Timeline & checkpoints</Label>
        <KV
          items={[
            ['Date range', `${pip.start} → ${pip.end}`],
            ['Working hours in scope', pip.timeRange ? `${pip.timeRange.startTime} – ${pip.timeRange.endTime}` : '—'],
            ['Cadence', pip.cadence ?? '—'],
          ]}
        />
        <Tags>
          {(pip.checkpoints ?? []).map((c) => {
            const done = pip.reviews.some((r) => r.date === c);
            return <Badge key={c} label={`${c}${done ? ' ✓' : ''}`} tone={done ? 'success' : 'muted'} />;
          })}
        </Tags>
        {(pip.checkpoints ?? []).length === 0 ? (
          <Muted style={{ fontSize: 12 }}>No checkpoints scheduled.</Muted>
        ) : null}
      </Card>

      {(pip.goals?.length ?? 0) > 0 || (pip.tasks?.length ?? 0) > 0 ? (
        <Card>
          <Label>Concerned goals & tasks</Label>
          {(pip.goals ?? []).map((g) => (
            <Box key={g.goalId}>
              <Txt>{g.title}</Txt>
              <Tags>
                <Badge label={g.status} tone="muted" />
                <Muted style={{ fontSize: 12 }}>{g.progress} %</Muted>
              </Tags>
            </Box>
          ))}
          {(pip.tasks ?? []).map((t) => (
            <Txt key={t}>• {t}</Txt>
          ))}
        </Card>
      ) : null}

      <Card>
        <Label>Objectives & measures</Label>
        {pip.objectives.map((o) => (
          <Box key={o.id}>
            <CheckRow
              checked={o.done}
              disabled={objectivesLocked}
              label={o.objective}
              onPress={() =>
                updatePIP(pip.id, {
                  objectives: pip.objectives.map((x) => (x.id === o.id ? { ...x, done: !x.done } : x)),
                })
              }>
              <Txt strike={o.done}>{o.objective}</Txt>
              <Muted style={{ fontSize: 12 }}>
                Measure: {o.measure}
                {o.targetDate ? ` · by ${o.targetDate}` : ''}
                {o.owner ? ` · owner ${o.owner}` : ''}
              </Muted>
            </CheckRow>
          </Box>
        ))}
        {(pip.support?.length ?? 0) > 0 ? (
          <Tags>
            <Muted style={{ fontSize: 12 }}>Support provided:</Muted>
            {pip.support.map((s) => (
              <Badge key={s} label={s} tone="muted" />
            ))}
          </Tags>
        ) : null}
        {(pip.attachments?.length ?? 0) > 0 ? (
          <Muted style={{ fontSize: 12 }}>Attachments: {pip.attachments.join(', ')}</Muted>
        ) : null}
      </Card>

      <Card>
        <Label>Checkpoint reviews</Label>
        {pip.reviews.map((r) => (
          <Box key={r.id}>
            <Txt>{r.notes}</Txt>
            <Muted style={{ fontSize: 12 }}>
              {r.by} · {r.date}
            </Muted>
          </Box>
        ))}
        {pip.reviews.length === 0 ? <Muted style={{ fontSize: 12 }}>No checkpoint notes yet.</Muted> : null}
        {mode === 'hr' ? (
          <>
            <Field label="Checkpoint note" value={note} onChangeText={setNote} placeholder="Add a checkpoint note" />
            <DateField label="Checkpoint date" value={noteDate} onChange={setNoteDate} />
            <Button
              title="Add"
              variant="outline"
              disabled={!note.trim() || !noteDate}
              onPress={() => {
                addPIPReview(pip.id, me.name, note.trim(), noteDate);
                updatePIP(pip.id, { history: entry(`Checkpoint note added (${noteDate})`) });
                setNote('');
                say('Checkpoint note added');
              }}
            />
          </>
        ) : null}
      </Card>

      {mode === 'hr' ? (
        <Card>
          <Field label="Manager remarks" multiline value={mgr} onChangeText={setMgr} />
          <Field label="HR remarks" multiline value={hr} onChangeText={setHr} />
          <Field label="Final evaluation" multiline value={evalText} onChangeText={setEvalText} />
          <Button
            title="Save remarks"
            variant="outline"
            onPress={() => {
              updatePIP(pip.id, { managerRemarks: mgr, hrRemarks: hr, finalEvaluation: evalText });
              say('PIP updated');
            }}
          />
        </Card>
      ) : null}

      {mode === 'self' ? (
        <Card>
          <KV
            items={[
              ['Manager remarks', pip.managerRemarks || '—'],
              ['HR remarks', pip.hrRemarks || '—'],
              ['Final evaluation', pip.finalEvaluation || '—'],
            ]}
          />
          {!pip.employeeAck && pip.empId === me.id ? (
            <Box tone="gold">
              <Field
                label="Your comment (optional)"
                multiline
                value={ack}
                onChangeText={setAck}
                placeholder="Your comment (optional)"
              />
              <Button
                title="Acknowledge the plan"
                onPress={() => {
                  ackPIP(pip.id, ack.trim());
                  say('Plan acknowledged');
                }}
              />
            </Box>
          ) : null}
        </Card>
      ) : null}
      <History items={pip.history} />

      <Buttons>
        <Button title="PIP PDF" variant="outline" onPress={pdf} />
        {manage && pip.status !== 'Archived' ? (
          <Button
            title="Archive"
            variant="outline"
            onPress={() => {
              updatePIP(pip.id, { status: 'Archived', history: entry('Archived') });
              say('PIP archived');
            }}
          />
        ) : null}
        {manage && open ? (
          <Button
            title="Mark failed"
            variant="danger"
            onPress={() => {
              if (!evalText.trim()) return say('Write the final evaluation before closing the plan.');
              close(
                'Failed',
                'Closed — objectives not met',
                {
                  title: `Improvement plan ${pip.id} closed`,
                  body: 'Outcome: objectives not met. Read the final evaluation on My Appraisals.',
                },
                'PIP marked failed',
              );
            }}
          />
        ) : null}
        {manage && open ? (
          <Button
            title="Mark successful"
            onPress={() => {
              if (!evalText.trim()) return say('Write the final evaluation before closing the plan.');
              if (pip.objectives.some((o) => !o.done))
                return say('Tick every objective as met before closing the plan as successful.');
              close(
                'Successful',
                'Closed — objectives met',
                {
                  title: `Improvement plan ${pip.id} closed — successful`,
                  body: 'Objectives met. Read the final evaluation on My Appraisals.',
                },
                'PIP marked successful',
              );
            }}
          />
        ) : null}
      </Buttons>
    </>
  );
}
