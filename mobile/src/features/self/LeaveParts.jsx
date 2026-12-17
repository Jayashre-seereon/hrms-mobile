/** My Leave pieces from the web: the withdraw dialog and the CL / EL clubbing card (MyLeaveView). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Alert, Text, View } from 'react-native';
import { listMyLeaveRequests, loadMyClubbing, withdrawLeaveRequest } from '@/api/leave';
import { errorMessage } from '@/lib/api';
import { Field, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { StatusPill, daysText, fmtRange } from './leaveKit';
import { useColors } from '@/ui/theme';

/**
 * Withdraw a pending request, or cancel an approved leave that has not started (the server allows both while
 * actions.can_cancel is true): a remark is required. `request` = null keeps it closed.
 */
export function WithdrawLeaveSheet({ request, onClose }) {
  const qc = useQueryClient();
  const [remark, setRemark] = useState('');
  const approved = request?.status === 'Approved';
  const close = () => {
    setRemark('');
    onClose();
  };
  const withdraw = useMutation({
    mutationFn: () => withdrawLeaveRequest(request.apiId ?? request.id, remark.trim()),
    onSuccess: () =>
      Alert.alert('Leave', approved ? `Leave ${request.id} cancelled.` : `Leave request ${request.id} withdrawn.`),
    onError: (err) => {
      const message = errorMessage(err, approved ? 'Could not cancel this leave.' : 'Could not withdraw this request.');
      // Already decided (or already withdrawn) since the screen was loaded.
      Alert.alert('Leave', err?.response?.status === 409 ? `${message}. Refreshing your requests.` : message);
    },
    onSettled: () => {
      close();
      qc.invalidateQueries({ queryKey: ['leave'] });
    },
  });
  const confirm = () => {
    if (!remark.trim())
      return Alert.alert('Leave', `Please enter a remark for ${approved ? 'cancelling' : 'withdrawing'} this leave.`);
    withdraw.mutate();
  };
  const r = request;
  const busyLabel = approved ? 'Cancelling…' : 'Withdrawing…';
  return (
    <Sheet
      visible={Boolean(r)}
      title={approved ? 'Cancel this approved leave?' : 'Withdraw this request?'}
      hint={
        r
          ? `${r.leaveType} · ${fmtRange(r.from, r.to)} · ${daysText(r.days)}. ${
              approved
                ? 'The leave is cancelled and the days go back to your balance.'
                : 'The request closes and the days go back to your balance.'
            }${
              r.clubParts
                ? ` This is a clubbed leave (${r.clubbing?.summary}): all ${r.clubParts.length} parts are ${approved ? 'cancelled' : 'withdrawn'} together.`
                : ''
            }`
          : ''
      }
      action={withdraw.isPending ? busyLabel : approved ? 'Cancel leave' : 'Withdraw'}
      actionVariant="danger"
      closeLabel={approved ? 'Keep leave' : 'Keep request'}
      disabled={!remark.trim() || withdraw.isPending}
      onAction={confirm}
      onClose={() => (withdraw.isPending ? null : close())}>
      <Field
        label="Remark *"
        value={remark}
        onChangeText={setRemark}
        multiline
        placeholder={approved ? 'Why are you cancelling it?' : 'Why are you withdrawing it?'}
      />
    </Sheet>
  );
}

/**
 * Web My Leave "CL / EL clubbing" card (GET /leave-requests/clubbing): how leave is deducted once Casual Leave is
 * used up — Casual Leave, then Earned Leave, then Loss of Pay. Optional: hidden when the call fails or is disabled.
 */
export function ClubbingCard() {
  const c = useColors();
  const query = useQuery({ queryKey: ['leave', 'clubbing'], queryFn: () => loadMyClubbing().catch(() => null) });
  // the same list My Leave shows: a clubbed leave is one row carrying its parts
  const requests = useQuery({ queryKey: ['leave', 'my-requests'], queryFn: listMyLeaveRequests });
  const club = query.data;
  if (!club?.enabled) return null;
  const clubbed = (requests.data ?? [])
    .filter((r) => r.clubParts && (r.status === 'Pending' || r.status === 'Approved'))
    .sort((a, b) => String(b.from).localeCompare(String(a.from)));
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
            <Muted style={{ fontSize: 12 }}>
              {club.order.length + 1}. {club.lopLeaveType || 'Loss of Pay (LOP)'}
            </Muted>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{club.lopUsed}</Text>
              <Muted style={{ fontSize: 12 }}>taken · unpaid</Muted>
            </View>
            <Muted style={{ fontSize: 11 }}>{club.lopPending} on hold · unpaid</Muted>
          </View>
        </View>
      ) : null}
      {club.note ? <Muted style={{ fontSize: 12 }}>{club.note}</Muted> : null}
      {clubbed.length ? (
        <View style={{ gap: 6 }}>
          <Muted style={{ fontSize: 11, fontWeight: '700' }}>YOUR CLUBBED LEAVE</Muted>
          {clubbed.map((r) => (
            <View key={r.id} style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 10, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ flex: 1, color: c.text, fontWeight: '700', fontSize: 13 }}>{r.clubbing?.summary}</Text>
                <StatusPill status={r.status} />
              </View>
              <Muted style={{ fontSize: 12 }}>
                {fmtRange(r.from, r.to)} · {daysText(r.days)} · {r.id}
              </Muted>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
