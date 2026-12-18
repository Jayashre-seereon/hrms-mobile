/**
 * One resignation on the Resignation Approvals page (web DetailDialog): read by id
 * (GET /career-exit/resignation-approvals/{id}) — the employee, the resignation, the letter, every step with who
 * decided it and their remark — with Approve / Reject when it waits at the viewer's step.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { getApprovalRequest, getApprovalSummary } from '@/api/careerExit';
import { DecisionSheet } from '@/features/exit/DecisionSheet';
import {
  ExitTimeline,
  Fact,
  FactBand,
  LetterChip,
  MyDecision,
  PersonRow,
  Quote,
  StatusPill,
  dayText,
  rolesText,
} from '@/features/exit/exitKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Loading } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

export default function ResignationRequestScreen() {
  const c = useColors();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams();
  const q = useQuery({ queryKey: ['career-exit', 'request', id], queryFn: () => getApprovalRequest(id), enabled: Boolean(id) });
  const summary = useQuery({ queryKey: ['career-exit', 'summary'], queryFn: getApprovalSummary, retry: false });
  const [decision, setDecision] = useState(null);
  const r = q.data;
  const rolesOf = (key) => rolesText(summary.data?.steps?.find((s) => s.key === key)?.roles);
  const canApprove = Boolean(r?.actions?.can_approve);
  const canReject = Boolean(r?.actions?.can_reject);

  return (
    <>
      <Header title={r?.request_no ? `Resignation ${r.request_no}` : 'Resignation'} />
      <Page onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
        {q.isLoading ? (
          <Loading />
        ) : q.error ? (
          <ErrorText>{errorMessage(q.error, 'Could not load the request.')}</ErrorText>
        ) : r ? (
          <>
            <DashPanel>
              <PersonRow
                name={r.employee?.name}
                sub={[r.employee?.code, r.employee?.designation, r.employee?.department].filter(Boolean).join(' · ')}
                right={<StatusPill status={r.status} label={r.status_label} />}
              />
              {r.status_message && r.status_message !== r.status_label ? (
                <Text style={{ color: c.muted, fontSize: 12.5 }}>{r.status_message}</Text>
              ) : null}
              <FactBand>
                <Fact label="Reason" value={r.reason} wide />
                <Fact label="Applied on" value={dayText(r.submitted_at)} />
                <Fact label="Reporting manager" value={r.reporting_manager || '—'} />
                <Fact label="Requested last day" value={dayText(r.requested_last_working_day)} />
                <Fact label="Final last day" value={dayText(r.final_last_working_day)} />
                <Fact label="Notice period" value={r.notice_period_days != null ? `${r.notice_period_days} days` : ''} />
                <Fact label="Letter" value={<LetterChip id={r.id} letter={r.letter} />} wide />
              </FactBand>
              {r.note ? (
                <View style={{ gap: 6 }}>
                  <Text style={{ color: c.muted, fontSize: 11.5, fontWeight: '600' }}>Resignation note</Text>
                  <Quote>{r.note}</Quote>
                </View>
              ) : null}
            </DashPanel>

            <DashPanel title="Approval progress" subtitle="One approval finishes a step">
              <ExitTimeline r={r} rolesOf={rolesOf} />
              <MyDecision row={r} />
            </DashPanel>

            {canApprove || canReject ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {canReject ? (
                  <View style={{ flex: 1 }}>
                    <Button title="Reject" variant="outline" icon="close" onPress={() => setDecision({ row: r, action: 'reject' })} />
                  </View>
                ) : null}
                {canApprove ? (
                  <View style={{ flex: 1 }}>
                    <Button title="Approve" icon="checkmark" onPress={() => setDecision({ row: r, action: 'approve' })} />
                  </View>
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}
      </Page>
      <DecisionSheet
        decision={decision}
        onClose={() => setDecision(null)}
        onDone={() => {
          setDecision(null);
          qc.invalidateQueries({ queryKey: ['career-exit'] });
        }}
      />
    </>
  );
}
