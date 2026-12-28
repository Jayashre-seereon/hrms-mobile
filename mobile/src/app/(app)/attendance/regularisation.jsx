import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import {
  decideRegularisation,
  getMyRegularisations,
  getRegularisationQueue,
  getTodayStatus,
  withdrawRegularisation,
} from '@/api/attendance';
import { errorMessage } from '@/lib/api';
import { ApprovalTimeline, RequestTimes } from '@/features/self/RegularisationParts';
import { ClockField } from '@/ui/ClockField';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { Badge, Fab, Header, QueryList, Segments } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { clockLabel, dayLabel } from '@/web/features/attendance/data/regularisation';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
const QUEUE_STATUSES = ['pending', 'approved', 'rejected', 'withdrawn', 'closed', 'all'];
// Web MyAttendanceView: these roles always get the approver queue (HR may also set the approved out time).
const HR_ROLES = ['HR', 'CHRO', 'Admin', 'SuperAdmin', 'BranchAdmin'];
const titleCase = (s) => s[0].toUpperCase() + s.slice(1).toLowerCase();
/** A request: whose / which day, status, the times, the reason and the approval steps. `children`: the actions. */
function RequestCard({ r, title, subtitle, children }) {
  const c = useColors();
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontSize: 15.5, fontWeight: '700' }}>{title}</Text>
          <Muted style={{ fontSize: 12.5 }}>{subtitle}</Muted>
        </View>
        <Badge label={titleCase(r.status)} tone={r.status === 'WITHDRAWN' ? 'muted' : undefined} />
      </View>
      <RequestTimes r={r} />
      <Text style={{ color: c.text, fontSize: 14 }}>{r.reason}</Text>
      <ApprovalTimeline r={r} />
      {children}
    </Card>
  );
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
              {dayLabel(m.date)} · in {clockLabel(m.in_time)}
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
      renderItem={(r) => (
        <RequestCard
          r={r}
          title={dayLabel(r.date)}
          subtitle={r.kind === 'ADD_DAY' ? 'Attendance to add' : 'Punch correction'}>
          {r.can_withdraw ? (
            <Button
              title="Withdraw"
              variant="outline"
              size="sm"
              loading={withdraw.isPending && withdraw.variables === r.id}
              onPress={() =>
                Alert.alert('Withdraw request', 'Withdraw this regularisation request?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Withdraw', style: 'destructive', onPress: () => withdraw.mutate(r.id) },
                ])
              }
            />
          ) : null}
        </RequestCard>
      )}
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
/** The status filter of the approver queue. */
function StatusChips({ value, onChange }) {
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {QUEUE_STATUSES.map((s) => {
        const on = s === value;
        return (
          <Pressable
            key={s}
            onPress={() => onChange(s)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{
              borderWidth: 1,
              borderColor: on ? c.primary : c.border,
              backgroundColor: on ? c.primary : c.card,
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: 7,
            }}>
            <Text style={{ color: on ? c.primaryText : c.muted, fontSize: 13, fontWeight: '600' }}>{titleCase(s)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
/** Approver queue — reporting managers, HR, and the roles holding a step of the regularisation approval flow. */
function Approvals() {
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
        header={<StatusChips value={status} onChange={setStatus} />}
        renderItem={(r) => (
          <RequestCard
            r={r}
            title={r.employee_name ?? 'Employee'}
            subtitle={[
              r.employee_code,
              dayLabel(r.date),
              r.kind === 'ADD_DAY' ? 'no punch for these hours; approving adds them' : 'punch correction',
            ]
              .filter(Boolean)
              .join(' · ')}>
            {r.can_decide ? (
              <View style={{ gap: 10 }}>
                {r.stage === 'HR' ? (
                  <ClockField
                    label="Change the out time (optional)"
                    placeholder="As requested"
                    value={outTimes[r.id] ?? ''}
                    start={r.requested_out_time}
                    onChange={(v) => setOutTimes((m) => ({ ...m, [r.id]: v }))}
                  />
                ) : null}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Reject"
                      variant="outline"
                      disabled={decide.isPending}
                      onPress={() => {
                        decide.reset();
                        setReason('');
                        setRejecting(r);
                      }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Approve"
                      disabled={decide.isPending}
                      loading={decide.isPending && decide.variables?.id === r.id}
                      onPress={() =>
                        decide.mutate({
                          id: r.id,
                          action: 'approve',
                          outTime: r.stage === 'HR' ? outTimes[r.id] : undefined,
                        })
                      }
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </RequestCard>
        )}
      />
      <Sheet
        visible={!!rejecting}
        title="Reject request"
        hint={rejecting ? `${rejecting.employee_name} · ${dayLabel(rejecting.date)}` : null}
        action="Reject"
        actionVariant="danger"
        disabled={!reason.trim() || decide.isPending}
        onAction={() => decide.mutate({ id: rejecting.id, action: 'reject', reason })}
        onClose={() => setRejecting(null)}>
        <Field
          label="Reason"
          value={reason}
          onChangeText={setReason}
          placeholder="Why is it rejected? The employee sees this."
          multiline
        />
        {decide.error ? <ErrorText>{errorMessage(decide.error)}</ErrorText> : null}
      </Sheet>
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
