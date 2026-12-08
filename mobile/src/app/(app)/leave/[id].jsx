import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { getMyLeaveRequest } from '@/api/leave';
import { WithdrawLeaveSheet } from '@/features/self/LeaveParts';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Loading, Muted, Row } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
export default function LeaveDetailScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams();
  const [open, setOpen] = useState(false);
  const q = useQuery({
    queryKey: ['leave', 'request', id],
    queryFn: () => getMyLeaveRequest(id),
    enabled: Boolean(id),
  });
  const r = q.data;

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
            <Card style={{ gap: 0 }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingBottom: 8,
                }}>
                <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{r.leaveType || 'Leave'}</Text>
                <Badge label={r.status} />
              </View>
              <Row label="From" value={fmtDate(r.from)} />
              <Row label="To" value={fmtDate(r.to)} />
              <Row label="Days" value={String(r.days)} />
              <Row label="Day part" value={r.dayPart} />
              <Row label="Reason" value={r.reasonCategory} />
              <Row label="Applied on" value={r.appliedOn ? fmtDate(r.appliedOn) : ''} />
              <Row label="Contact" value={r.contactDuringLeave} />
              <Row label="Location" value={r.locationDuringLeave} />
              <Row label="Handover to" value={r.handoverTo} />
              {r.deductedAs ? <Row label="Deducted as (clubbing)" value={r.deductedAs} /> : null}
            </Card>

            {r.description ? (
              <Card style={{ gap: 4 }}>
                <Muted>Description</Muted>
                <Text style={{ color: c.text, fontSize: 15 }}>{r.description}</Text>
              </Card>
            ) : null}

            {r.handoverNotes ? (
              <Card style={{ gap: 4 }}>
                <Muted>Handover notes</Muted>
                <Text style={{ color: c.text, fontSize: 15 }}>{r.handoverNotes}</Text>
              </Card>
            ) : null}

            {r.decisionReason || r.decidedBy ? (
              <Card style={{ gap: 4 }}>
                <Muted>{r.status === 'Cancelled' ? 'Withdrawal remark' : 'Decision'}</Muted>
                {r.decisionReason ? <Text style={{ color: c.text, fontSize: 15 }}>{r.decisionReason}</Text> : null}
                <Muted style={{ fontSize: 12 }}>
                  {[r.decidedBy, r.decidedOn ? fmtDate(r.decidedOn) : ''].filter(Boolean).join(' · ')}
                </Muted>
              </Card>
            ) : null}

            {r.documents.length ? (
              <Card style={{ gap: 4 }}>
                <Muted>Documents</Muted>
                {r.documents.map((d, i) => (
                  <Text key={i} style={{ color: c.text }}>
                    {d}
                  </Text>
                ))}
              </Card>
            ) : null}

            {/* Only a pending request can be withdrawn (same rule as the web). */}
            {r.status === 'Pending' ? (
              <Button title="Withdraw request" variant="danger" onPress={() => setOpen(true)} />
            ) : null}
          </>
        ) : null}
      </Page>

      <WithdrawLeaveSheet request={open ? r : null} onClose={() => setOpen(false)} />
    </>
  );
}
