/**
 * Resignation & Exit (web /emp/resignation, MyResignationView). Server data only:
 *  - the employee's resignations, newest first (GET /career-exit/resignation-requests/mine), the latest with its three
 *    approvals; withdraw while it waits, with the mail to the first approver (POST …/withdraw)
 *  - once approved: the notice period and the Full & Final settlement (GET /career-exit/fnf/mine)
 *  - with none open: apply (/resignation/apply) and the route a resignation takes (GET /career-exit/flow)
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { getMyRecord } from '@/api/auth';
import { getExitFlow, getMyFnf, getMyResignations, withdrawResignation } from '@/api/careerExit';
import { resignationError } from '@/api/resignation';
import {
  ASSET_TONE,
  AssetProgress,
  BackLink,
  ExitRoute,
  ExitTimeline,
  FNF_TONE,
  Fact,
  FactBand,
  LetterChip,
  MailFields,
  Quote,
  StatusPill,
  dayText,
  inr,
  rolesText,
} from '@/features/exit/exitKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { dayDiff } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field, Loading } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

/** A resignation is open while it waits for approval or once it is approved (notice period): no new one then. */
const isOpen = (r) => r?.status === 'Pending' || r?.status === 'Approved';

export default function ResignationScreen() {
  const router = useRouter();
  const me = useCurrentUser();
  const mine = useQuery({ queryKey: ['resignation', 'mine'], queryFn: getMyResignations });
  const flow = useQuery({ queryKey: ['career-exit', 'flow'], queryFn: getExitFlow, retry: false });
  const record = useQuery({ queryKey: ['me', 'record'], queryFn: () => getMyRecord(), retry: false });
  const latest = mine.data?.[0] ?? null;
  const earlier = (mine.data ?? []).slice(1);
  const open = isOpen(latest);
  const approved = latest?.status === 'Approved';
  const fnf = useQuery({ queryKey: ['resignation', 'fnf'], queryFn: getMyFnf, enabled: approved });
  const [withdrawing, setWithdrawing] = useState(null);

  const rec = record.data?.record ?? record.data;
  const manager = latest?.reporting_manager || rec?.reporting_manager?.name || '';
  // Who a step waits for: the item names it; the company's flow when it does not.
  const rolesOf = (key) => rolesText(flow.data?.steps?.find((s) => s.key === key)?.roles);
  const refresh = () => Promise.all([mine.refetch(), flow.refetch(), approved ? fnf.refetch() : null]);

  return (
    <>
      <Header title="Resignation & Exit" />
      <Page onRefresh={refresh} refreshing={mine.isRefetching}>
        <IntroText open={open} />
        {mine.isLoading ? (
          <Loading />
        ) : mine.error ? (
          <ErrorText>{errorMessage(mine.error, 'Could not load your resignation.')}</ErrorText>
        ) : (
          <>
            {!open ? <StartPanel manager={manager} onApply={() => router.push('/resignation/apply')} /> : null}
            {latest ? (
              <ResignationPanels r={latest} title={open ? 'My resignation' : 'Last resignation'} rolesOf={rolesOf} onWithdraw={() => setWithdrawing(latest)} />
            ) : null}
            {approved ? <FnfPanel q={fnf} /> : null}
            {!open ? (
              <DashPanel title="How the exit process works" subtitle="Three approvals, then your notice period">
                <ExitRoute flow={flow.data} />
              </DashPanel>
            ) : null}
            {earlier.length ? <EarlierPanel items={earlier} /> : null}
          </>
        )}
      </Page>
      <WithdrawSheet
        key={withdrawing?.id ?? 'none'}
        r={withdrawing}
        name={me.name}
        to={rolesOf('first-approval') || 'Your first approver'}
        onClose={() => setWithdrawing(null)}
      />
    </>
  );
}

function IntroText({ open }) {
  const c = useColors();
  return (
    <Text style={{ color: c.muted, fontSize: 13.5, lineHeight: 19 }}>
      {open
        ? 'Track your resignation through its three approvals and your notice period.'
        : 'Apply for resignation here. It is approved in three steps, then your notice period starts.'}
    </Text>
  );
}

function StartPanel({ manager, onApply }) {
  const c = useColors();
  return (
    <DashPanel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={[styles.bubble, { backgroundColor: c.primarySoft }]}>
          <Ionicons name="exit-outline" size={20} color={c.primary} />
        </View>
        <Text style={{ flex: 1, color: c.text, fontSize: 15, fontWeight: '700' }}>No resignation in progress</Text>
      </View>
      <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>
        Your reporting manager is <Text style={{ color: c.text, fontWeight: '700' }}>{manager || 'your reporting manager'}</Text>.
        When you apply, HR may open a retention discussion before the exit proceeds; if you complete the exit and return
        within the continuity window, your original joining date is kept.
      </Text>
      <Button title="Apply for resignation" icon="paper-plane-outline" onPress={onApply} />
    </DashPanel>
  );
}

/** Days left of the notice period, from the final last working day. */
function NoticeBand({ r }) {
  const c = useColors();
  const [green] = tone(c, 'green');
  if (r.status !== 'Approved' || !r.final_last_working_day) return null;
  const left = dayDiff(r.final_last_working_day);
  return (
    <View style={[styles.notice, { backgroundColor: c.mutedBg }]}>
      <View style={{ alignItems: 'center', minWidth: 58 }}>
        <Text style={{ color: green, fontSize: 28, fontWeight: '800' }}>{Math.max(0, left)}</Text>
        <Text style={{ color: c.muted, fontSize: 11, fontWeight: '600' }}>{left === 1 ? 'day left' : 'days left'}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{left < 0 ? 'Notice period over' : 'On notice period'}</Text>
        <Text style={{ color: c.muted, fontSize: 12.5 }}>
          Last working day {dayText(r.final_last_working_day, { weekday: true })}
        </Text>
        {r.notice_period_days != null ? (
          <Text style={{ color: c.muted, fontSize: 12.5 }}>{r.notice_period_days}-day notice period</Text>
        ) : null}
      </View>
    </View>
  );
}

/** The resignation (web ApiResignationCard) and where it stands in the three approvals. */
function ResignationPanels({ r, title, rolesOf, onWithdraw }) {
  const c = useColors();
  return (
    <>
      <DashPanel>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{title}</Text>
            <Text style={{ color: c.muted, fontSize: 12.5 }}>
              {r.request_no} · applied {dayText(r.submitted_at)}
            </Text>
          </View>
          <StatusPill status={r.status} />
        </View>
        {r.status_message && r.status_message !== r.status ? (
          <Text style={{ color: c.muted, fontSize: 12.5, marginTop: -4 }}>{r.status_message}</Text>
        ) : null}
        <NoticeBand r={r} />
        <FactBand>
          <Fact label="Reason" value={r.reason} wide />
          <Fact label="Requested last working day" value={dayText(r.requested_last_working_day)} />
          <Fact label="Final last working day" value={dayText(r.final_last_working_day)} />
          <Fact label="Reporting manager" value={r.reporting_manager || '—'} />
          <Fact label="Notice period" value={r.notice_period_days != null ? `${r.notice_period_days} days` : ''} />
          <Fact label="Letter" value={<LetterChip id={r.id} letter={r.letter} />} wide />
        </FactBand>
        <Quote>{r.note}</Quote>
      </DashPanel>

      <DashPanel title="Approval progress" subtitle="Each step is done by the role your company chose">
        <ExitTimeline r={r} rolesOf={rolesOf} />
        {r.actions?.can_withdraw ? (
          <Button title="Withdraw resignation" variant="outline" icon="arrow-undo-outline" onPress={onWithdraw} />
        ) : null}
      </DashPanel>
    </>
  );
}

/** The employee's own Full & Final settlement (web MyFnfCard): what to return, and the figures once it is settled. */
function FnfPanel({ q }) {
  const c = useColors();
  if (q.isLoading)
    return (
      <DashPanel title="Full & Final settlement">
        <Loading />
      </DashPanel>
    );
  if (q.error)
    return (
      <DashPanel title="Full & Final settlement">
        <ErrorText>{errorMessage(q.error, 'Could not load your settlement.')}</ErrorText>
      </DashPanel>
    );
  const item = q.data;
  if (!item) return null;
  const assets = item.assets ?? [];
  const pending = assets.filter((a) => a.status === 'Pending').length;
  const settled = item.status === 'Settled' && item.totals;
  const net = Number(item.totals?.net_payable ?? 0);
  return (
    <DashPanel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Ionicons name="cube-outline" size={18} color={c.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>Full & Final settlement</Text>
          <Text style={{ color: c.muted, fontSize: 12 }}>{item.no}</Text>
        </View>
        <StatusPill status={item.status} tones={FNF_TONE} />
      </View>

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 13.5 }}>Assets to return</Text>
          <AssetProgress total={assets.length} pending={pending} />
        </View>
        {assets.length ? (
          <View style={[styles.list, { borderColor: c.border }]}>
            {assets.map((a, i) => (
              <View key={a.id} style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ color: c.text, fontSize: 13.5, fontWeight: '600' }}>
                    {a.name || a.asset_type}
                    {a.tag ? <Text style={{ color: c.muted, fontSize: 12, fontWeight: '500' }}>  {a.tag}</Text> : null}
                  </Text>
                  {a.asset_type ? <Text style={{ color: c.muted, fontSize: 12 }}>{a.asset_type}</Text> : null}
                </View>
                <StatusPill status={a.status} label={a.status === 'Pending' ? 'To be returned' : a.status} tones={ASSET_TONE} />
              </View>
            ))}
          </View>
        ) : (
          <Text style={{ color: c.muted, fontSize: 13 }}>You hold no company assets, so there is nothing to return.</Text>
        )}
      </View>

      {settled ? (
        <View style={[styles.notice, { backgroundColor: c.mutedBg }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600' }}>
              {net >= 0 ? 'Net amount paid to you' : 'Amount recovered from you'}
            </Text>
            <Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>{inr(Math.abs(net))}</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>
              Earnings {inr(item.totals.earnings)} · Deductions {inr(item.totals.total_deductions)}
              {item.settled?.payment_reference ? ` · Payment ${item.settled.payment_reference}` : ''}
            </Text>
          </View>
        </View>
      ) : (
        <Text style={{ color: c.muted, fontSize: 12.5 }}>Your settlement amount is shown here once the company has settled it.</Text>
      )}
    </DashPanel>
  );
}

/** The employee's older resignations (rejected or withdrawn). */
function EarlierPanel({ items }) {
  const c = useColors();
  return (
    <DashPanel title="Earlier requests">
      <View style={[styles.list, { borderColor: c.border }]}>
        {items.map((r, i) => (
          <View key={r.id} style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ color: c.text, fontSize: 13.5, fontWeight: '600' }}>
                {r.reason}
              </Text>
              <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
                {r.request_no} · applied {dayText(r.submitted_at)}
              </Text>
              {r.status_message ? (
                <Text numberOfLines={2} style={{ color: c.muted, fontSize: 12 }}>
                  {r.status_message}
                </Text>
              ) : null}
            </View>
            <StatusPill status={r.status} />
          </View>
        ))}
      </View>
    </DashPanel>
  );
}

/**
 * Withdraw a resignation still waiting (web ApiResignationCard): remarks first, then the mail to the first approver,
 * prefilled from them and editable before it is sent.
 */
function WithdrawSheet({ r, name, to, onClose }) {
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [mail, setMail] = useState(null);
  const [error, setError] = useState('');
  const withdraw = useMutation({
    mutationFn: () =>
      withdrawResignation(r.id, {
        remarks: note.trim(),
        email_subject: mail.subject.trim(),
        email_message: mail.body.trim(),
      }),
    onSuccess: () => {
      Alert.alert('Resignation', 'Resignation withdrawn.');
      onClose();
    },
    onError: (e) => setError(resignationError(e, 'Could not withdraw the resignation.')),
    // the request may have moved on meanwhile: show where it stands now either way
    onSettled: () => qc.invalidateQueries({ queryKey: ['resignation'] }),
  });
  const writeMail = () => {
    setError('');
    setMail({
      subject: `Resignation withdrawn - ${name}`,
      body: [
        `I am writing to withdraw my resignation request ${r.request_no}.`,
        `Remarks: ${note.trim()}`,
        'Kindly treat the request as cancelled. No further action is needed on it.',
      ].join('\n\n'),
    });
  };
  return (
    <Sheet
      visible={!!r}
      title={`Withdraw ${r?.request_no ?? 'resignation'}?`}
      hint={
        mail
          ? 'This mail goes to your first approver. You can edit it before it is sent.'
          : 'The approval stops and you can apply again later.'
      }
      action={mail ? (withdraw.isPending ? 'Withdrawing…' : 'Send and withdraw') : 'Withdraw'}
      actionVariant="danger"
      disabled={withdraw.isPending || (mail ? !mail.subject.trim() || !mail.body.trim() : !note.trim())}
      onAction={mail ? () => withdraw.mutate() : writeMail}
      onClose={() => (withdraw.isPending ? null : onClose())}>
      {mail ? (
        <>
          <BackLink label="Edit remarks" onPress={() => setMail(null)} />
          <MailFields mail={mail} onChange={setMail} to={to} />
        </>
      ) : (
        <Field
          label="Remarks *"
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={500}
          placeholder="Why are you withdrawing your resignation?"
        />
      )}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bubble: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 14, padding: 12 },
  list: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
});
