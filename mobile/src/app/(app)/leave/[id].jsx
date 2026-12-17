/**
 * One leave request (GET /leave-requests/{id}): summary, approval progress, details and documents; withdraw while
 * pending, or cancel an approved leave until its first day (actions.can_cancel).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getMyLeaveRequest } from '@/api/leave';
import { DashPanel } from '@/features/self/DashboardSections';
import { WithdrawLeaveSheet } from '@/features/self/LeaveParts';
import {
  ApprovalTimeline,
  ClubParts,
  FileChips,
  StatusPill,
  cancelledAfterApproval,
  daysText,
  fmtDay,
  fmtRange,
  useLeaveFlow,
} from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Loading } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';

function Fact({ label, value, wide }) {
  const c = useColors();
  if (value == null || value === '') return null;
  return (
    <View style={{ flexBasis: wide ? '100%' : '46%', flexGrow: 1, gap: 2 }}>
      <Text style={{ color: c.muted, fontSize: 11.5, fontWeight: '600' }}>{label}</Text>
      <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '500' }}>{value}</Text>
    </View>
  );
}

export default function LeaveDetailScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams();
  const [withdrawing, setWithdrawing] = useState(null);
  const { steps } = useLeaveFlow();
  const q = useQuery({ queryKey: ['leave', 'request', id], queryFn: () => getMyLeaveRequest(id), enabled: Boolean(id) });
  const r = q.data;
  const [gold, goldSoft] = tone(c, 'gold');

  return (
    <>
      <Header title={r?.id ? `Leave ${r.id}` : 'Leave request'} />
      <Page onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
        {q.isLoading ? (
          <Loading />
        ) : q.error ? (
          <ErrorText>{errorMessage(q.error, 'Could not load leave request details.')}</ErrorText>
        ) : r ? (
          <>
            <DashPanel>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ flex: 1, color: c.text, fontSize: 18, fontWeight: '800' }}>{r.leaveType || 'Leave'}</Text>
                <StatusPill status={r.status} label={cancelledAfterApproval(r) ? 'Cancelled' : undefined} />
              </View>
              <Text style={{ color: c.muted, fontSize: 12.5, marginTop: -6 }}>
                {r.id} · applied {fmtDay(r.appliedOn)}
              </Text>
              <View style={[styles.band, { backgroundColor: c.mutedBg }]}>
                <Fact label="Dates" value={fmtRange(r.from, r.to)} wide />
                <Fact
                  label="Days"
                  value={`${daysText(r.days)}${r.dayPart && !/full/i.test(r.dayPart) ? ` · ${r.dayPart}` : ''}`}
                />
                <Fact label="Reason" value={r.reasonCategory || '—'} />
              </View>
              {r.clubParts ? (
                <ClubParts r={r} />
              ) : r.clubbing ? (
                <View style={[styles.note, { backgroundColor: goldSoft }]}>
                  <Ionicons name="layers-outline" size={15} color={gold} />
                  <Text style={{ flex: 1, color: gold, fontSize: 12.5 }}>
                    Part of a clubbed leave: {r.clubbing.summary} ({daysText(r.clubbing.totalDays)} applied as{' '}
                    {r.clubbing.requestedLeaveType}).
                  </Text>
                </View>
              ) : null}
            </DashPanel>

            <DashPanel title="Approval progress">
              <ApprovalTimeline r={r} steps={steps} />
            </DashPanel>

            {r.description || r.contactDuringLeave || r.locationDuringLeave || r.handoverTo || r.handoverNotes || r.files?.length ? (
              <DashPanel title="Details">
                <View style={styles.facts}>
                  <Fact label="Description" value={r.description} wide />
                  <Fact label="Contact during leave" value={r.contactDuringLeave} />
                  <Fact label="Location during leave" value={r.locationDuringLeave} />
                  <Fact label="Handover to" value={r.handoverTo} />
                  <Fact label="Handover notes" value={r.handoverNotes} wide />
                </View>
                {r.files?.length ? (
                  <View style={{ gap: 6 }}>
                    <Text style={{ color: c.muted, fontSize: 11.5, fontWeight: '600' }}>Documents</Text>
                    <FileChips files={r.files} />
                  </View>
                ) : null}
              </DashPanel>
            ) : null}

            {r.canCancel ? (
              <Button
                title={r.status === 'Approved' ? 'Cancel leave' : 'Withdraw request'}
                variant="danger"
                icon="arrow-undo-outline"
                onPress={() => setWithdrawing(r)}
              />
            ) : null}
          </>
        ) : null}
      </Page>
      <WithdrawLeaveSheet
        request={withdrawing}
        onClose={() => {
          setWithdrawing(null);
          q.refetch();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  band: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, borderRadius: 14, padding: 12 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, padding: 10 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, columnGap: 12 },
});
