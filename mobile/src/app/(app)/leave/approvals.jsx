import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { decideLeaveApproval, listLeaveApprovals } from '@/api/leave';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Button, Card, ErrorText, Muted } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Header, ItemCard, MenuRow, Page, QueryList, Segments } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { ExportBar } from '@/ui/ExportBar';
/** The web "Leave Applications Register" export. */
function registerExport(rows) {
  const count = (status) => String(rows.filter((r) => r.status === status).length);
  return {
    name: 'leave-applications',
    title: 'Leave Applications Register',
    subtitle: 'Leave requests with approval decisions and notes',
    summary: [
      { label: 'Applications', value: String(rows.length) },
      { label: 'Pending', value: count('Pending') },
      { label: 'Approved', value: count('Approved') },
      { label: 'Rejected', value: count('Rejected') },
    ],
    columns: [
      'Reference',
      'Employee',
      'Emp ID',
      'Leave Type',
      'From',
      'To',
      'Days',
      'Description',
      'Attachment',
      'Status',
      'Note',
    ],
    rows: rows.map((r) => [
      r.id,
      r.employee,
      r.empCode,
      r.leaveType,
      r.from,
      r.to,
      r.days,
      r.description,
      r.documents.join(', ') || '—',
      r.statusLabel || r.status,
      r.decisionReason || '—',
    ]),
  };
}
/** Each part of the page is one screen of the "leave" module on the role permission screen (web LeaveView LEAVE_TABS). */
const SCREEN = {
  applications: 'leave.leave.leave-requests',
  balance: 'leave.leave.leave-balances',
  compOff: 'leave.leave.comp-off-approvals',
};

export default function LeaveApprovalsScreen() {
  const c = useColors();
  const qc = useQueryClient();
  const router = useRouter();
  // Web LeaveView: a tab shows with View on its screen; Approve / Reject / CSV (Export) / PDF (Print) are separate
  // actions on Leave Applications (web LeaveApplicationsTab).
  const { canScreen } = useAccess();
  const canApplications = canScreen(SCREEN.applications, 'View');
  const canBalance = canScreen(SCREEN.balance, 'View');
  const canCompOff = canScreen(SCREEN.compOff, 'View');
  const canApprove = canScreen(SCREEN.applications, 'Approve');
  const canReject = canScreen(SCREEN.applications, 'Reject');
  const formats = [
    canScreen(SCREEN.applications, 'Export') ? 'csv' : null,
    canScreen(SCREEN.applications, 'Print') ? 'pdf' : null,
  ].filter(Boolean);
  const [tab, setTab] = useState('pending');
  const [decision, setDecision] = useState(null);
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const query = useQuery({
    queryKey: ['leave', 'approvals'],
    queryFn: () => listLeaveApprovals(),
    enabled: canApplications,
  });
  const all = query.data ?? [];
  const filtered = all.filter((r) => (tab === 'pending' ? r.status === 'Pending' : r.status !== 'Pending'));
  const pendingCount = all.filter((r) => r.status === 'Pending').length;
  // QueryList takes the query; give it the filtered rows.
  const view = { ...query, data: filtered };
  const decide = useMutation({
    mutationFn: () => decideLeaveApproval(decision.row, decision.action, remark),
    onSuccess: () => {
      const verb = decision?.action === 'approve' ? 'approved' : 'rejected';
      setDecision(null);
      qc.invalidateQueries({ queryKey: ['leave'] });
      Alert.alert('Leave', `Request ${verb}.`);
    },
    onError: (err) => setError(errorMessage(err, 'Could not save the decision.')),
  });
  const open = (row, action) => {
    setRemark('');
    setError('');
    setDecision({ row, action });
  };
  const links =
    canBalance || canCompOff ? (
      <Card style={{ gap: 0, paddingVertical: 0 }}>
        {canBalance ? (
          <MenuRow
            icon="wallet-outline"
            label="Balance Leave"
            hint="Balances credited to date, per employee"
            onPress={() => router.push('/admin/leave-balance')}
          />
        ) : null}
        {canCompOff ? (
          <MenuRow
            icon="repeat-outline"
            label="Comp-off"
            hint="Redemption requests and balances"
            onPress={() => router.push('/admin/comp-off')}
          />
        ) : null}
      </Card>
    ) : null;
  if (!canApplications)
    return (
      <Page>
        <Header title="Leave approvals" />
        {links ?? (
          <Card>
            <Muted>You do not have access to any Leave screen. Ask your administrator for permission.</Muted>
          </Card>
        )}
      </Page>
    );
  const mayApprove = (r) => r.canApprove && canApprove;
  const mayReject = (r) => r.canReject && canReject;
  return (
    <>
      <Header title="Leave approvals" />
      <QueryList
        query={view}
        keyOf={(r) => `${r.level}-${r.apiId ?? r.id}`}
        empty={tab === 'pending' ? 'No requests waiting for you.' : 'No decided requests yet.'}
        header={
          <View style={{ gap: 12, marginBottom: 4 }}>
            {links}
            <Segments
              value={tab}
              onChange={(v) => setTab(v)}
              options={[
                { label: `Pending${pendingCount ? ` (${pendingCount})` : ''}`, value: 'pending' },
                { label: 'History', value: 'history' },
              ]}
            />
            {formats.length ? (
              <ExportBar formats={formats} disabled={!all.length} getData={() => registerExport(all)} />
            ) : null}
          </View>
        }
        renderItem={(r) => (
          <ItemCard
            title={r.employee || r.empCode || 'Employee'}
            badge={<Badge label={r.statusLabel || r.status} tone={badgeTone(r.status)} />}
            lines={[
              [r.empCode, r.designation, r.department].filter(Boolean).join(' · '),
              `${r.leaveType} · ${fmtDate(r.from)}${r.to && r.to !== r.from ? ` → ${fmtDate(r.to)}` : ''} · ${r.days} day${r.days === 1 ? '' : 's'}`,
              r.available !== null ? `Balance available: ${r.available}` : null,
              r.description ? `“${r.description}”` : null,
              r.level === 'hr' ? 'HR approval step' : null,
              r.statusNote || null,
              r.decisionReason ? `Note: ${r.decisionReason}` : null,
              r.documents.length ? `Documents: ${r.documents.join(', ')}` : null,
            ]}>
            {r.status === 'Pending' && (mayApprove(r) || mayReject(r)) ? (
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                {mayReject(r) ? (
                  <View style={{ flex: 1 }}>
                    <Button title="Reject" variant="outline" onPress={() => open(r, 'reject')} />
                  </View>
                ) : null}
                {mayApprove(r) ? (
                  <View style={{ flex: 1 }}>
                    <Button title="Approve" onPress={() => open(r, 'approve')} />
                  </View>
                ) : null}
              </View>
            ) : r.status === 'Pending' && r.actionMessage ? (
              <Muted style={{ fontSize: 12, marginTop: 4 }}>{r.actionMessage}</Muted>
            ) : null}
          </ItemCard>
        )}
      />

      <Modal visible={decision !== null} transparent animationType="fade" onRequestClose={() => setDecision(null)}>
        <View style={styles.backdrop}>
          <View style={[styles.dialog, { backgroundColor: c.card }]}>
            <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>
              {decision?.action === 'approve' ? 'Approve leave' : 'Reject leave'}
            </Text>
            <Muted>
              {decision
                ? `${decision.row.employee} · ${decision.row.leaveType} · ${decision.row.from} → ${decision.row.to}`
                : ''}
            </Muted>
            <TextInput
              value={remark}
              onChangeText={setRemark}
              placeholder={decision?.action === 'reject' ? 'Reason for rejection (required)' : 'Remark (optional)'}
              placeholderTextColor={c.muted}
              multiline
              style={[styles.input, { color: c.text, borderColor: c.border }]}
            />
            <ErrorText>{error}</ErrorText>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button
                  title="Cancel"
                  variant="outline"
                  onPress={() => setDecision(null)}
                  disabled={decide.isPending}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title={decision?.action === 'approve' ? 'Approve' : 'Reject'}
                  variant={decision?.action === 'approve' ? 'primary' : 'danger'}
                  onPress={() => decide.mutate()}
                  loading={decide.isPending}
                  disabled={decision?.action === 'reject' && !remark.trim()}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
function badgeTone(status) {
  const s = status.toLowerCase();
  if (s === 'approved') return 'success';
  if (s === 'rejected' || s === 'cancelled') return 'danger';
  if (s === 'pending') return 'warning';
  return undefined;
}
const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 24 },
  dialog: { borderRadius: 16, padding: 20, gap: 12 },
  input: { minHeight: 90, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 15, textAlignVertical: 'top' },
});
