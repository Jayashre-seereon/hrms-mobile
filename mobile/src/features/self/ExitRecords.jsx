/**
 * The exit file of the web My Resignation screen (MyResignationView + ExitPieces + the employee parts of
 * SeparationPieces): workflow, notice period, clearance, trail, exit survey and full & final settlement. These records
 * live on the device in the web app too (exit-data / separation-data), so every block is marked as sample data.
 */
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Box, InfoGrid, ToneBadge } from '@/features/performance/parts';
import { Button, Field, Muted, Row } from '@/ui/components';
import { Progress } from '@/ui/dashboard';
import { Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import {
  CLEARANCE_AREAS,
  clearanceTone,
  EXIT_STEPS,
  fmtDate,
  markExitInterview,
  noticeProgress,
  stageTone,
  stepIndex,
  withdrawResignation,
} from '@/web/features/exit/data/exit-data';
import { addExitSurvey, useExitSurveys, useFnf } from '@/web/features/exit/data/separation-data';
import { inr } from '@/web/lib/store';
import { Rating, SampleNote, Section, Steps } from './parts';

const NOTICE_STAGES = ['Notice Period', 'HR Clearance', 'Final Settlement', 'Exit Completed'];

const SURVEY_Q = [
  { key: 'manager', label: 'Relationship with manager' },
  { key: 'culture', label: 'Team culture & respect' },
  { key: 'growth', label: 'Learning & career growth' },
  { key: 'comp', label: 'Compensation & benefits' },
  { key: 'workLife', label: 'Work-life balance' },
];

function ExitStepper({ request }) {
  const c = useColors();
  const rejected = request.stage === 'Manager Rejected' || request.stage === 'HR Rejected';
  const withdrawn = request.stage === 'Withdrawn' || request.stage === 'Retained';
  const active = stepIndex(request.stage);
  const completed = request.stage === 'Exit Completed';
  return (
    <Section title="Exit Workflow" right={<ToneBadge label={request.stage} cls={stageTone(request.stage)} />} sample>
      <Steps
        steps={EXIT_STEPS}
        current={completed ? -1 : active}
        done={(i) => !rejected && !withdrawn && (completed || i < active)}
        failed={rejected || withdrawn}
      />
      {rejected ? (
        <Text style={{ color: c.danger, fontSize: 12.5 }}>
          {request.stage === 'Manager Rejected'
            ? `Rejected by ${request.managerDecision?.by}: ${request.managerDecision?.note}`
            : `Rejected by HR (${request.hrDecision?.by}): ${request.hrDecision?.note}`}
        </Text>
      ) : null}
    </Section>
  );
}

function NoticePeriod({ request }) {
  if (!NOTICE_STAGES.includes(request.stage))
    return (
      <Section title="Notice Period" sample>
        <Muted style={{ fontSize: 13 }}>
          Your notice period is confirmed by HR when the resignation is accepted. It will appear here with your confirmed
          last working day and a live countdown.
        </Muted>
      </Section>
    );
  const { served, remaining, pct } = noticeProgress(request);
  return (
    <Section title="Notice Period" sample>
      <InfoGrid
        items={[
          ['Notice length', `${request.noticeDays ?? 0} days`],
          ['Started on', fmtDate(request.noticeStart)],
          ['Last working day', fmtDate(request.noticeEnd)],
          ['Days remaining', `${remaining}`],
        ]}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Muted style={{ fontSize: 12 }}>
          {served} of {request.noticeDays ?? 0} days served
        </Muted>
        <Muted style={{ fontSize: 12 }}>{pct}%</Muted>
      </View>
      <Progress value={pct / 100} />
      <Muted style={{ fontSize: 12 }}>
        Exit interview {request.exitInterviewDone ? 'done' : 'pending'} · F&F {request.fnfSettled ? 'settled' : 'pending'}
      </Muted>
    </Section>
  );
}

function Clearance({ request }) {
  const c = useColors();
  return (
    <Section title="HR Clearance Checklist" sample>
      {CLEARANCE_AREAS.map((a) => {
        const item = request.clearances?.[a.key];
        if (!item) return null;
        return (
          <Box key={a.key}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 13.5, flex: 1 }}>{a.label}</Text>
              <ToneBadge label={item.status} cls={clearanceTone(item.status)} />
            </View>
            <Muted style={{ fontSize: 11.5 }}>
              {a.owner} · officer {item.officer || '—'}
              {item.ticked?.length ? ` · ${item.ticked.length}/${a.checklist.length} items` : ''}
            </Muted>
            {item.note ? <Text style={{ color: c.text, fontSize: 12.5 }}>{item.note}</Text> : null}
            {item.by ? (
              <Muted style={{ fontSize: 11.5 }}>
                {item.by} · {fmtDate(item.on)}
              </Muted>
            ) : null}
          </Box>
        );
      })}
    </Section>
  );
}

function Trail({ request }) {
  const c = useColors();
  return (
    <Section title="Exit Trail" sample>
      {[...(request.timeline ?? [])].reverse().map((t, i) => (
        <View key={i} style={{ borderLeftWidth: 2, borderColor: c.primary, paddingLeft: 10, gap: 2 }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 13.5 }}>{t.stage}</Text>
          <Muted style={{ fontSize: 11.5 }}>
            {t.by} · {t.role} · {fmtDate(t.on)}
          </Muted>
          {t.note ? <Muted style={{ fontSize: 12.5 }}>{t.note}</Muted> : null}
        </View>
      ))}
    </Section>
  );
}

function ExitSurvey({ request, by }) {
  const c = useColors();
  const done = useExitSurveys().find((s) => s.exitId === request.id);
  const [ratings, setRatings] = useState({ manager: 0, culture: 0, growth: 0, comp: 0, workLife: 0 });
  const [rejoin, setRejoin] = useState('Maybe');
  const [recommend, setRecommend] = useState('Yes');
  const [reason, setReason] = useState(request.reason);
  const [feedback, setFeedback] = useState('');
  if (done)
    return (
      <Section title={`Exit survey · ${done.id}`} sample>
        <InfoGrid items={SURVEY_Q.map((q) => [q.label, `${done.ratings[q.key]}/5`])} />
        <Text style={{ color: c.text, fontSize: 12.5 }}>
          Primary reason: {done.reason} · Would rejoin: {done.rejoin} · Would recommend: {done.recommend}
        </Text>
        <Muted>{done.feedback}</Muted>
        {done.interviewNotes ? (
          <Text style={{ color: c.text, fontSize: 12.5 }}>
            Interviewer ({done.interviewer}): {done.interviewNotes}
          </Text>
        ) : null}
      </Section>
    );
  const options = ['Yes', 'Maybe', 'No'].map((o) => ({ value: o, label: o }));
  const submit = () => {
    if (by.id !== request.empId) return Alert.alert('Exit survey', 'Only the employee can submit their own exit survey.');
    addExitSurvey({
      exitId: request.id,
      empId: request.empId,
      employee: request.empName,
      dept: request.dept,
      submittedOn: new Date().toISOString().slice(0, 10),
      reason,
      ratings,
      rejoin,
      recommend,
      feedback,
      interviewer: 'Self-service',
      interviewNotes: '',
    });
    if (!request.exitInterviewDone)
      markExitInterview(request.id, by, {
        mode: 'Employee portal',
        note: 'Exit survey submitted from the employee portal.',
      });
    Alert.alert('Exit survey', 'Exit survey submitted');
  };
  return (
    <Section title="Exit survey / interview form" sample>
      <Muted style={{ fontSize: 12 }}>
        Responses are visible to the HR Head and the Unit / Department Head only. Form layout comes from the Doc Master
        &quot;Exit Survey Form&quot; template.
      </Muted>
      {SURVEY_Q.map((q) => (
        <View key={q.key} style={{ gap: 6 }}>
          <Text style={{ color: c.text, fontSize: 14 }}>{q.label}</Text>
          <Rating value={ratings[q.key]} onChange={(n) => setRatings({ ...ratings, [q.key]: n })} />
        </View>
      ))}
      <Field label="Primary reason" value={reason} onChangeText={setReason} />
      <Select label="Would you rejoin?" value={rejoin} options={options} onChange={setRejoin} />
      <Select label="Recommend the company?" value={recommend} options={options} onChange={setRecommend} />
      <Field
        label="Feedback"
        value={feedback}
        onChangeText={setFeedback}
        multiline
        placeholder="What could we have done differently?"
      />
      <Button title="Submit survey" disabled={!Object.values(ratings).every((v) => v > 0)} onPress={submit} />
    </Section>
  );
}

function MyFnf({ exitId }) {
  const c = useColors();
  const f = useFnf().find((x) => x.exitId === exitId);
  if (!f) return null;
  const line = (label, value, color, bold) => (
    <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
      <Text style={{ color: bold ? c.text : c.muted, fontSize: 13.5, fontWeight: bold ? '700' : '400', flex: 1 }}>
        {label}
      </Text>
      <Text style={{ color: color ?? c.text, fontSize: 13.5, fontWeight: bold ? '800' : '500' }}>{value}</Text>
    </View>
  );
  return (
    <Section title={`Full & Final settlement · ${f.id}`} right={<ToneBadge label={f.status} />} sample>
      {f.lines
        .filter((l) => l.enabled)
        .map((l) =>
          line(
            l.label,
            `${l.kind === 'deduction' ? '−' : ''}${inr(l.amount)}`,
            l.kind === 'deduction' ? c.danger : undefined,
          ),
        )}
      <View style={{ borderTopWidth: 1, borderColor: c.border, paddingTop: 8 }}>
        {line('Net payable', inr(f.net), c.primary, true)}
      </View>
      {f.paidOn ? (
        <Muted style={{ fontSize: 12 }}>
          Paid on {f.paidOn} · ref {f.paymentRef}
        </Muted>
      ) : null}
    </Section>
  );
}

/** A resignation that is still moving through the workflow. */
export function ActiveExit({ request: req, me }) {
  const c = useColors();
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [note, setNote] = useState('');
  const message = {
    'Manager Review': `Waiting for ${req.managerName} to review your resignation.`,
    'HR Review': 'Your manager approved. HR is reviewing the resignation and will confirm your notice period.',
    'Notice Period': 'HR accepted your resignation. Your notice period is running — see the countdown below.',
    'HR Clearance':
      'Clearance checklist in progress — finance, payroll, documents, project handover, assets, IT access and admin. Return your assets and complete the handover.',
    'Final Settlement': `All clearances received. Your full & final settlement is being processed${req.exitInterviewDone ? '' : ' — please submit the exit survey below'}.`,
    Retained: `Your resignation was withdrawn after the retention discussion on ${fmtDate(req.retainedOn)} — your employment continues on the existing records.`,
  }[req.stage];
  const decision = (who, d) =>
    d ? (
      <Box tone="muted">
        <Text style={{ color: c.text, fontSize: 12.5 }}>
          <Text style={{ fontWeight: '700' }}>
            {who} · {d.action}
          </Text>{' '}
          — {d.by}, {fmtDate(d.on)}. {d.note}
        </Text>
      </Box>
    ) : null;
  const withdraw = () => {
    const ok = withdrawResignation(req.id, me, note.trim());
    setWithdrawOpen(false);
    Alert.alert(
      'Resignation',
      ok ? 'Resignation withdrawn' : 'Your manager has already acted — speak to HR to withdraw.',
    );
  };
  return (
    <>
      <ExitStepper request={req} />
      <Section title="My Resignation" sample>
        <View>
          <Row label="Reference" value={req.id} />
          <Row label="Applied on" value={fmtDate(req.appliedOn)} />
          <Row label="Reason" value={req.reason} />
          <Row label="Requested last working day" value={fmtDate(req.requestedLwd)} />
          <Row label="Reporting manager" value={req.managerName} />
          <Row label="Letter" value={req.document || 'Not attached'} />
        </View>
        {req.description ? <Muted>{req.description}</Muted> : null}
        {decision('Manager', req.managerDecision)}
        {decision('HR', req.hrDecision)}
        {message ? (
          <Box tone={req.stage === 'Manager Review' ? 'gold' : 'primary'}>
            <Text style={{ color: c.text, fontSize: 12.5 }}>{message}</Text>
          </Box>
        ) : null}
        {req.stage === 'Manager Review' ? (
          <Button
            title="Withdraw resignation"
            variant="outline"
            onPress={() => {
              setNote('');
              setWithdrawOpen(true);
            }}
          />
        ) : null}
      </Section>
      <NoticePeriod request={req} />
      <Clearance request={req} />
      <Trail request={req} />
      {NOTICE_STAGES.includes(req.stage) ? <ExitSurvey request={req} by={me} /> : null}
      <MyFnf exitId={req.id} />
      <Sheet
        visible={withdrawOpen}
        title="Withdraw resignation"
        hint={`This closes ${req.id}. You can submit a new resignation later.`}
        action="Withdraw"
        disabled={!note.trim()}
        onAction={withdraw}
        onClose={() => setWithdrawOpen(false)}>
        <Field label="Reason *" value={note} onChangeText={setNote} multiline />
      </Sheet>
    </>
  );
}

/** A completed or retained exit. */
export function ClosedExit({ request: r }) {
  const c = useColors();
  const completed = r.stage === 'Exit Completed';
  return (
    <>
      <ExitStepper request={r} />
      <Section title={completed ? `Exit completed on ${fmtDate(r.completedOn)}` : 'Resignation withdrawn — you have been retained'}>
        <SampleNote />
        <Text style={{ color: c.muted, fontSize: 13.5 }}>
          {completed
            ? `Last working day ${fmtDate(r.noticeEnd ?? r.requestedLwd)}. Relieving and experience letters have been issued${r.fnfRef ? ` · F&F reference ${r.fnfRef}` : ''}.`
            : `Closed on ${fmtDate(r.retainedOn)} after the retention discussion; your employment continues on the existing records.`}
        </Text>
      </Section>
      <MyFnf exitId={r.id} />
      <Trail request={r} />
    </>
  );
}

export function ExitHistory({ rows }) {
  const c = useColors();
  if (!rows.length) return null;
  return (
    <Section title="My exit records" sample>
      {rows.map((r) => (
        <Box key={r.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: c.text, fontSize: 13, flex: 1 }}>
              <Text style={{ fontWeight: '700' }}>{r.id}</Text> · applied {fmtDate(r.appliedOn)} · {r.reason}
            </Text>
            <ToneBadge label={r.stage} cls={stageTone(r.stage)} />
          </View>
        </Box>
      ))}
    </Section>
  );
}
