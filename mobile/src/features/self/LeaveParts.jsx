/** My Leave pieces from the web: the withdraw dialog and the comp-off card (MyLeaveView, CompOffCard). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Alert, Text, View } from 'react-native';
import { getMyCompOffSummary, withdrawCompOffRedemption } from '@/api/attendance';
import { loadMyClubbing, withdrawLeaveRequest } from '@/api/leave';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { useCompOffAutoAccrual, useCompOffLedgerOf } from '@/web/features/travel/data/compoff-data';
import { LinkText, SampleNote, Section } from './parts';

/** Withdraw a pending request: a remark is required. `request` = null keeps it closed. */
export function WithdrawLeaveSheet({ request, onClose }) {
  const qc = useQueryClient();
  const [remark, setRemark] = useState('');
  const close = () => {
    setRemark('');
    onClose();
  };
  const withdraw = useMutation({
    mutationFn: () => withdrawLeaveRequest(request.apiId ?? request.id, remark.trim()),
    onSuccess: () => Alert.alert('Leave', `Leave request ${request.id} withdrawn.`),
    onError: (err) => {
      const message = errorMessage(err, 'Could not withdraw this request.');
      // Already decided (or already withdrawn) since the screen was loaded.
      Alert.alert('Leave', err?.response?.status === 409 ? `${message}. Refreshing your requests.` : message);
    },
    onSettled: () => {
      close();
      qc.invalidateQueries({ queryKey: ['leave'] });
    },
  });
  const confirm = () => {
    if (!remark.trim()) return Alert.alert('Leave', 'Please enter a remark for withdrawing this leave.');
    withdraw.mutate();
  };
  const r = request;
  return (
    <Sheet
      visible={Boolean(r)}
      title="Withdraw leave request?"
      hint={
        r
          ? `${r.leaveType} · ${r.from} → ${r.to} (${r.days} day${Number(r.days) === 1 ? '' : 's'}). The request will be closed and the days return to your balance.`
          : ''
      }
      action={withdraw.isPending ? 'Withdrawing...' : 'Withdraw'}
      disabled={!remark.trim() || withdraw.isPending}
      onAction={confirm}
      onClose={() => (withdraw.isPending ? null : close())}>
      <Field
        label="Remark *"
        value={remark}
        onChangeText={setRemark}
        multiline
        placeholder="Why are you withdrawing this leave?"
      />
    </Sheet>
  );
}

/** Credits and debits kept by the web's comp-off store (the server has no ledger endpoint). */
function LedgerSheet({ visible, onClose }) {
  const c = useColors();
  const me = useCurrentEmployee();
  useCompOffAutoAccrual(me.id);
  const ledger = useCompOffLedgerOf(me.id);
  return (
    <Sheet visible={visible} title="Comp-off ledger" hint="Every credit and debit, in order." onClose={onClose}>
      <SampleNote />
      {ledger.length === 0 ? <Muted>No comp-off activity yet.</Muted> : null}
      {ledger.map((e) => (
        <View key={e.id} style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 10, gap: 2 }}>
          <Text style={{ color: e.type === 'Credit' ? c.primary : c.danger, fontWeight: '700' }}>
            {e.type === 'Credit' ? '+' : '−'}
            {e.days} day(s)
          </Text>
          <Muted style={{ fontSize: 12 }}>
            {e.reason} · {e.createdOn}
          </Muted>
        </View>
      ))}
    </Sheet>
  );
}

function Stat({ label, value }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: c.mutedBg, borderRadius: 10, paddingVertical: 8 }}>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>{value ?? 0}</Text>
      <Muted style={{ fontSize: 11 }}>{label}</Muted>
    </View>
  );
}

/** Comp-off on My Leave: server balance and latest redemptions. */
export function CompOffCard() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const [ledger, setLedger] = useState(false);
  // Same query as the Comp-off screen.
  const query = useQuery({ queryKey: ['attendance', 'comp-off'], queryFn: getMyCompOffSummary });
  const withdraw = useMutation({
    mutationFn: (id) => withdrawCompOffRedemption(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance', 'comp-off'] });
      Alert.alert('Comp-off', 'Withdrawn');
    },
    onError: (err) => Alert.alert('Comp-off', errorMessage(err, 'Could not withdraw this redemption.')),
  });
  const s = query.data;
  const redemptions = (s?.redemptions ?? []).map((r) => ({
    id: r.id || r.redemption_code,
    from: r.from_date || r.fromDate,
    to: r.to_date || r.toDate,
    days: r.days || (r.half_day ? 0.5 : 1),
    status: r.status,
  }));
  const onHold = redemptions
    .filter((r) => r.status === 'Pending Approval')
    .reduce((sum, r) => sum + Number(r.days), 0);
  const free = Math.max(0, Number(s?.available ?? 0) - onHold);
  return (
    <Section title="Comp-off" action="View all" onAction={() => router.push('/attendance/comp-off')}>
      {query.isLoading ? (
        <Loading />
      ) : query.error ? (
        <ErrorText>{errorMessage(query.error, 'Could not load your comp-off balance.')}</ErrorText>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Stat label="Earned" value={s?.earned} />
          <Stat label="Redeemed" value={s?.redeemed} />
          <Stat label="Available" value={s?.available} />
        </View>
      )}
      <Muted style={{ fontSize: 12 }}>
        Credited automatically when you work on a declared off day or are on tour during one — no request needed for the
        credit itself. Redeeming a comp-off day needs your HOD&apos;s approval.
      </Muted>
      {redemptions.slice(0, 3).map((r) => (
        <View
          key={String(r.id)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 10,
            padding: 8,
          }}>
          <Text style={{ color: c.text, fontSize: 12.5, flex: 1 }}>
            {r.from} → {r.to} · {r.days}d
          </Text>
          <Badge label={r.status} tone={r.status === 'Pending Approval' ? 'warning' : undefined} />
          {r.status === 'Pending Approval' ? (
            <LinkText label="Withdraw" danger disabled={withdraw.isPending} onPress={() => withdraw.mutate(r.id)} />
          ) : null}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button title="Ledger" variant="outline" onPress={() => setLedger(true)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Redeem comp-off"
            variant="outline"
            disabled={!s || free <= 0}
            onPress={() => router.push('/attendance/comp-off-new')}
          />
        </View>
      </View>
      {ledger ? <LedgerSheet visible onClose={() => setLedger(false)} /> : null}
    </Section>
  );
}

/**
 * Web My Leave "CL / EL clubbing" card (GET /leave-requests/clubbing): how leave is deducted once Casual Leave is
 * used up — Casual Leave, then Earned Leave, then Loss of Pay. Optional: hidden when the call fails or is disabled.
 */
export function ClubbingCard() {
  const c = useColors();
  const query = useQuery({ queryKey: ['leave', 'clubbing'], queryFn: () => loadMyClubbing().catch(() => null) });
  const club = query.data;
  if (!club?.enabled) return null;
  const box = (soft) => ({
    borderWidth: 1,
    borderColor: soft ? c.danger : c.border,
    backgroundColor: soft ? c.dangerSoft : c.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  });
  const arrow = <Ionicons name="arrow-down" size={14} color={c.muted} style={{ alignSelf: 'center' }} />;
  return (
    <View style={{ borderWidth: 1, borderColor: c.border, backgroundColor: c.card, borderRadius: 12, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Ionicons name="layers-outline" size={16} color={c.primary} />
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>CL / EL clubbing</Text>
        {club.rule ? <Badge label={club.rule} tone="primary" /> : null}
      </View>
      <Muted style={{ fontSize: 12 }}>Applied automatically when you apply</Muted>
      {club.order.map((b, i) => (
        <View key={b.code + b.leaveType} style={{ gap: 6 }}>
          {i > 0 ? arrow : null}
          <View style={box(false)}>
            <Muted style={{ fontSize: 12 }}>
              {i + 1}. {b.leaveType}
            </Muted>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Text style={{ color: b.remaining <= 0 ? c.danger : c.text, fontSize: 20, fontWeight: '700' }}>
                {b.remaining}
              </Text>
              <Muted style={{ fontSize: 12 }}>
                of {b.total} {b.code} left
              </Muted>
            </View>
            <Muted style={{ fontSize: 11 }}>
              {b.used} used · {b.pending} on hold
            </Muted>
          </View>
        </View>
      ))}
      {club.lopAvailable ? (
        <View style={{ gap: 6 }}>
          {club.order.length > 0 ? arrow : null}
          <View style={box(true)}>
            <Muted style={{ fontSize: 12 }}>{club.order.length + 1}. Loss of Pay (LOP)</Muted>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{club.lopUsed}</Text>
              <Muted style={{ fontSize: 12 }}>LOP day(s) taken</Muted>
            </View>
            <Muted style={{ fontSize: 11 }}>{club.lopPending} on hold · unpaid</Muted>
          </View>
        </View>
      ) : null}
      {club.note ? <Muted style={{ fontSize: 12 }}>{club.note}</Muted> : null}
    </View>
  );
}

/**
 * Web Apply-leave clubbing preview (GET /leave-requests/clubbing/preview): which leave types the selected dates are
 * deducted from. Shown only when the leave is clubbed or (partly) Loss of Pay.
 */
export function ClubbingPreview({ preview }) {
  const c = useColors();
  if (!preview || !preview.parts.length || !(preview.clubbed || preview.lopDays > 0)) return null;
  return (
    <View style={{ borderWidth: 1, borderColor: c.gold, backgroundColor: c.goldSoft, borderRadius: 8, padding: 10, gap: 4 }}>
      <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>
        {preview.clubbed
          ? `This leave will be clubbed: ${preview.summary}`
          : `This leave will be Loss of Pay: ${preview.summary}`}
      </Text>
      {preview.parts.map((p) => (
        <Text key={`${p.code}-${p.from}-${p.to}`} style={{ color: c.text, fontSize: 12 }}>
          • {p.days} day{p.days === 1 ? '' : 's'} · {p.leaveType} · {p.from}
          {p.to !== p.from ? ` → ${p.to}` : ''}
          {p.paid ? '' : ' · unpaid, deducted from salary'}
        </Text>
      ))}
      {preview.clubbed ? (
        <Muted style={{ fontSize: 12 }}>One request is created per leave type and each follows its own approval.</Muted>
      ) : null}
    </View>
  );
}
