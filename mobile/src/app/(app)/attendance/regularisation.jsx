import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, Pressable, Text, TextInput, View } from 'react-native';
import {
  decideRegularisation,
  getMyRegularisations,
  getRegularisationQueue,
  getTodayStatus,
  withdrawRegularisation,
} from '@/api/attendance';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Muted } from '@/ui/components';
import { fmtDate, fmtTime } from '@/ui/format';
import { Badge, DateField, Fab, Header, ItemCard, QueryList, Segments, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
const QUEUE_STATUSES = ['pending', 'approved', 'rejected', 'withdrawn', 'closed', 'all'];
// Web MyAttendanceView: these roles always get the approver queue (HR may also set the approved out time).
const HR_ROLES = ['HR', 'CHRO', 'Admin', 'SuperAdmin', 'BranchAdmin'];
/** "Pending · First approval" (the company's regularisation approval flow) or "Pending · Manager" / "Pending · HR". */
function statusLabel(r) {
  const stage = r.stage_label || (r.stage === 'HR' ? 'HR' : 'Manager');
  return r.status === 'PENDING' && r.stage ? `Pending · ${stage}` : r.status;
}
/** Who a flow step waits for ("With Asha, Ravi"), or null. */
function waitingFor(r) {
  return r.status === 'PENDING' && r.pending_with?.length ? `With ${r.pending_with.join(', ')}` : null;
}
/** Small text action of a banner row (web: the outline "Withdraw" / "Request again" buttons). */
function RowLink({ label, onPress, disabled, danger }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={8} accessibilityRole="button">
      <Text style={{ color: danger ? c.danger : c.primary, fontWeight: '600', opacity: disabled ? 0.4 : 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}
/**
 * "Missed punch-outs" banner from GET /attendance/today → missed_punch_outs (web RegularisationPieces
 * MissedPunchBanner): pending → Withdraw; rejected → "Rejected" + Request again; requesting is off in a locked month.
 */
function MissedBanner() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const today = useQuery({ queryKey: ['attendance', 'today'], queryFn: getTodayStatus });
  const withdraw = useMutation({
    mutationFn: (id) => withdrawRegularisation(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
      Alert.alert('Regularisation', 'Request withdrawn');
    },
    onError: (err) => Alert.alert('Withdraw', errorMessage(err)),
  });
  const missed = today.data?.missed_punch_outs ?? [];
  const locked = Boolean(today.data?.locked);
  if (!missed.length) return null;
  return (
    <Card style={{ borderColor: c.warning, gap: 8 }}>
      <Text style={{ color: c.text, fontWeight: '600' }}>You forgot to punch out</Text>
      <Muted>These days are not counted until regularised.</Muted>
      {locked ? (
        <Text style={{ color: c.danger, fontSize: 12.5 }}>Attendance for this month is locked.</Text>
      ) : null}
      {missed.map((m) => {
        const reg = m.regularisation;
        return (
          <View key={String(m.punch_id)} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: c.text, flexGrow: 1 }}>
              {fmtDate(m.date)} · in {fmtTime(m.in_time)}
            </Text>
            {reg?.status === 'PENDING' ? (
              <>
                <Badge label="Pending" tone="warning" />
                <RowLink
                  label="Withdraw"
                  danger
                  disabled={withdraw.isPending && withdraw.variables === reg.id}
                  onPress={() =>
                    Alert.alert('Withdraw request', 'Withdraw this regularisation request?', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Withdraw', style: 'destructive', onPress: () => withdraw.mutate(reg.id) },
                    ])
                  }
                />
              </>
            ) : null}
            {reg?.status === 'REJECTED' ? <Badge label="Rejected" tone="danger" /> : null}
            {!reg || reg.status === 'REJECTED' ? (
              <RowLink
                label={reg ? 'Request again' : 'Request regularisation'}
                disabled={locked}
                onPress={() =>
                  router.push({
                    pathname: '/attendance/regularisation-new',
                    params: { punch_id: String(m.punch_id), date: m.date, in_time: m.in_time ?? '' },
                  })
                }
              />
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}
function MyRequests() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['attendance', 'regularisations', 'mine'],
    queryFn: () => getMyRegularisations(),
  });
  const withdraw = useMutation({
    mutationFn: (id) => withdrawRegularisation(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attendance'] }),
    onError: (err) => Alert.alert('Withdraw', errorMessage(err)),
  });
  return (
    <QueryList
      query={query}
      empty="No regularisation requests yet."
      header={<MissedBanner />}
      renderItem={(r) => {
        const d = r.hr_decision ?? r.manager_decision;
        return (
          <ItemCard
            title={fmtDate(r.date)}
            badge={<Badge label={statusLabel(r)} tone={r.status === 'PENDING' ? 'warning' : undefined} />}
            lines={[
              r.kind === 'ADD_DAY' ? 'No punch that day' : null,
              `${r.requested_in_time ? `In ${fmtTime(r.requested_in_time)} · out` : 'Out'} ${fmtTime(
                r.approved_out_time || r.requested_out_time
              )}${r.next_day ? ' (+1 day)' : ''}`,
              r.reason,
              waitingFor(r),
              d ? `Decision: ${d.reason || d.status}` : null,
            ]}>
            {r.can_withdraw ? (
              <View style={{ marginTop: 6 }}>
                <Button
                  title="Withdraw"
                  variant="outline"
                  loading={withdraw.isPending && withdraw.variables === r.id}
                  onPress={() =>
                    Alert.alert('Withdraw request', 'Withdraw this regularisation request?', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Withdraw', style: 'destructive', onPress: () => withdraw.mutate(r.id) },
                    ])
                  }
                />
              </View>
            ) : null}
          </ItemCard>
        );
      }}
    />
  );
}
/**
 * Who sees the approver queue (web RegularisationApprovals): HR / admin roles always; anyone else (a reporting
 * manager, or a role given a step of the regularisation approval flow) only once their queue has had a request
 * (GET …/regularisation-requests?status=all&limit=1).
 */
function useApproverAccess() {
  const role = useCurrentUser().role;
  const isHr = HR_ROLES.includes(role);
  const probe = useQuery({
    queryKey: ['attendance', 'regularisations', 'queue', 'probe'],
    queryFn: () => getRegularisationQueue({ status: 'all', limit: 1 }),
    enabled: !isHr,
  });
  return { isHr, visible: isHr || (probe.data?.length ?? 0) > 0 };
}
/** Approver queue — reporting managers, HR, and the roles holding a step of the regularisation approval flow. */
function Approvals() {
  const c = useColors();
  const qc = useQueryClient();
  const [status, setStatus] = useState('pending');
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  // Web: the last step (HR, or the flow's final approval) may correct the out time ({ [requestId]: 'HH:MM' }).
  const [outTimes, setOutTimes] = useState({});
  const query = useQuery({
    queryKey: ['attendance', 'regularisations', 'queue', status],
    queryFn: () => getRegularisationQueue({ status }),
  });
  const decide = useMutation({
    mutationFn: ({ id, action, reason, outTime }) =>
      decideRegularisation(id, {
        action,
        ...(reason?.trim() ? { reason: reason.trim() } : {}),
        ...(action === 'approve' && outTime ? { approved_out_time: outTime } : {}),
      }),
    onSuccess: (res, v) => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
      setRejecting(null);
      setReason('');
      setOutTimes(({ [v.id]: _done, ...rest }) => rest);
      Alert.alert('Regularisation', res?.message || (v.action === 'approve' ? 'Approved' : 'Rejected'));
    },
    onError: (err) => Alert.alert('Regularisation', errorMessage(err)),
  });
  return (
    <>
      <QueryList
        query={query}
        empty="No requests in this list."
        header={
          <Select
            label="Status"
            value={status}
            onChange={setStatus}
            options={QUEUE_STATUSES.map((s) => ({ label: s[0].toUpperCase() + s.slice(1), value: s }))}
          />
        }
        renderItem={(r) => (
          <ItemCard
            title={`${r.employee_name ?? 'Employee'}${r.employee_code ? ` · ${r.employee_code}` : ''}`}
            badge={<Badge label={statusLabel(r)} tone={r.status === 'PENDING' ? 'warning' : undefined} />}
            lines={[
              `${fmtDate(r.date)} · in ${fmtTime(r.requested_in_time)} · out ${fmtTime(r.requested_out_time)}${r.next_day ? ' (+1 day)' : ''}`,
              r.kind === 'ADD_DAY' ? 'No punch that day · approving adds the attendance' : null,
              r.reason,
              waitingFor(r),
            ]}>
            {r.can_decide ? (
              <View style={{ gap: 8, marginTop: 6 }}>
                {r.stage === 'HR' ? (
                  <DateField
                    label="Approved out time (optional)"
                    mode="time"
                    value={outTimes[r.id] ?? ''}
                    onChange={(v) => setOutTimes((m) => ({ ...m, [r.id]: v }))}
                  />
                ) : null}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Approve"
                      loading={
                        decide.isPending && decide.variables?.id === r.id && decide.variables?.action === 'approve'
                      }
                      onPress={() =>
                        decide.mutate({
                          id: r.id,
                          action: 'approve',
                          outTime: r.stage === 'HR' ? outTimes[r.id] : undefined,
                        })
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button title="Reject" variant="danger" onPress={() => setRejecting(r)} />
                  </View>
                </View>
              </View>
            ) : null}
          </ItemCard>
        )}
      />
      <Modal visible={!!rejecting} transparent animationType="fade" onRequestClose={() => setRejecting(null)}>
        <View style={{ flex: 1, backgroundColor: '#0006', justifyContent: 'center', padding: 24 }}>
          <Card style={{ gap: 12 }}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>Reject request</Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Reason (required)"
              placeholderTextColor={c.muted}
              multiline
              style={{
                minHeight: 80,
                borderWidth: 1,
                borderColor: c.border,
                borderRadius: 12,
                padding: 12,
                color: c.text,
                textAlignVertical: 'top',
              }}
            />
            {decide.error ? <ErrorText>{errorMessage(decide.error)}</ErrorText> : null}
            <Button
              title="Reject"
              variant="danger"
              disabled={!reason.trim()}
              loading={decide.isPending}
              onPress={() => rejecting && decide.mutate({ id: rejecting.id, action: 'reject', reason })}
            />
            <Button title="Cancel" variant="outline" onPress={() => setRejecting(null)} />
          </Card>
        </View>
      </Modal>
    </>
  );
}
export default function RegularisationScreen() {
  const router = useRouter();
  const [chosen, setTab] = useState('mine');
  const { visible } = useApproverAccess();
  // Web: the approvals card is not shown at all to someone who is not an approver.
  const tab = visible ? chosen : 'mine';
  return (
    <View style={{ flex: 1 }}>
      <Header title="Regularisation" />
      {visible ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <Segments
            value={tab}
            onChange={setTab}
            options={[
              { label: 'My requests', value: 'mine' },
              { label: 'Approvals', value: 'queue' },
            ]}
          />
        </View>
      ) : null}
      {tab === 'mine' ? <MyRequests /> : <Approvals />}
      {tab === 'mine' ? <Fab onPress={() => router.push('/attendance/regularisation-new')} /> : null}
    </View>
  );
}
