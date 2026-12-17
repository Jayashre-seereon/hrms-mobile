/**
 * Team leave approvals (web Leave Applications), for reporting managers, HR Managers and the roles of the saved flow:
 * GET /leave-approvals (first step) + /hr-leave-approvals (final step); approve / reject with a remark (required to
 * reject). Opened from My Leave's "Team approvals" card and the Assigned modules menu.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { decideLeaveApproval, listLeaveApprovals, namesText } from '@/api/leave';
import { DashPanel } from '@/features/self/DashboardSections';
import {
  ClubParts,
  EmptyNote,
  FileChips,
  FilterChips,
  StatTile,
  StatusPill,
  TileGrid,
  daysText,
  fmtDay,
  fmtRange,
  isoOf,
} from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Button, Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { initials } from '@/ui/format';
import { Header, Page } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';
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
};

export default function LeaveApprovalsScreen() {
  const qc = useQueryClient();
  // Web LeaveView: the screen shows with View on Leave Applications; Approve / Reject / CSV (Export) / PDF (Print)
  // are separate actions on it (web LeaveApplicationsTab).
  const { canScreen } = useAccess();
  const canApplications = canScreen(SCREEN.applications, 'View');
  const canApprove = canScreen(SCREEN.applications, 'Approve');
  const canReject = canScreen(SCREEN.applications, 'Reject');
  const formats = [
    canScreen(SCREEN.applications, 'Export') ? 'csv' : null,
    canScreen(SCREEN.applications, 'Print') ? 'pdf' : null,
  ].filter(Boolean);
  const [filter, setFilter] = useState('Pending');
  const [decision, setDecision] = useState(null);
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const query = useQuery({
    queryKey: ['leave', 'approvals'],
    queryFn: () => listLeaveApprovals(),
    enabled: canApplications,
  });
  const all = query.data ?? [];
  const count = (st) => all.filter((r) => r.status === st).length;
  const shown = all.filter((r) => filter === 'All' || r.status === filter);
  const decide = useMutation({
    mutationFn: () => decideLeaveApproval(decision.row, decision.action, remark),
    onSuccess: () => {
      const { row, action } = decision;
      setDecision(null);
      qc.invalidateQueries({ queryKey: ['leave'] });
      Alert.alert(
        'Leave',
        action === 'approve'
          ? `${row.employee}'s leave approved${row.level === 'manager' ? ' — sent on for final approval' : ''}.`
          : `${row.employee}'s leave rejected.`,
      );
    },
    onError: (err) => setError(errorMessage(err, 'Could not save the decision.')),
  });
  const open = (row, action) => {
    setRemark('');
    setError('');
    setDecision({ row, action });
  };
  if (!canApplications)
    return (
      <Page>
        <Header title="Team approvals" />
        <Card>
          <Muted>You do not have access to any Leave screen. Ask your administrator for permission.</Muted>
        </Card>
      </Page>
    );
  const mayApprove = (r) => r.canApprove && canApprove;
  const mayReject = (r) => r.canReject && canReject;
  const approving = decision?.action === 'approve';
  return (
    <>
      <Header title="Team approvals" />
      <Page onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
        <TileGrid>
          <StatTile icon="time-outline" toneName="gold" label="Waiting" value={query.isLoading ? null : count('Pending')} note="Need a decision" onPress={() => setFilter('Pending')} active={filter === 'Pending'} />
          <StatTile icon="checkmark-circle-outline" toneName="green" label="Approved" value={query.isLoading ? null : count('Approved')} note="By the approvers" onPress={() => setFilter('Approved')} active={filter === 'Approved'} />
          <StatTile icon="close-circle-outline" toneName="red" label="Rejected" value={query.isLoading ? null : count('Rejected')} note="With a reason" onPress={() => setFilter('Rejected')} active={filter === 'Rejected'} />
          <StatTile icon="file-tray-outline" toneName="slate" label="All requests" value={query.isLoading ? null : all.length} note="In your queue" onPress={() => setFilter('All')} active={filter === 'All'} />
        </TileGrid>

        {formats.length ? <ExportBar formats={formats} disabled={!all.length} getData={() => registerExport(all)} /> : null}

        <DashPanel title="Team leave requests" subtitle="Requests you approve, newest first">
          <FilterChips
            value={filter}
            onChange={setFilter}
            options={[
              { key: 'Pending', label: 'Waiting', count: count('Pending') },
              { key: 'Approved', label: 'Approved', count: count('Approved') },
              { key: 'Rejected', label: 'Rejected', count: count('Rejected') },
              { key: 'Cancelled', label: 'Withdrawn', count: count('Cancelled') },
              { key: 'All', label: 'All', count: all.length },
            ]}
          />
          {query.isLoading ? (
            <Loading />
          ) : query.error ? (
            <ErrorText>{errorMessage(query.error, 'Could not load team requests.')}</ErrorText>
          ) : shown.length === 0 ? (
            <EmptyNote
              icon="checkmark-done-outline"
              title={filter === 'Pending' ? 'All caught up' : 'Nothing here'}
              text={filter === 'Pending' ? 'No leave request is waiting for you.' : 'No requests with this status.'}
            />
          ) : (
            <View style={{ gap: 10 }}>
              {shown.map((r) => (
                <ApprovalCard
                  key={`${r.level}-${r.apiId ?? r.id}`}
                  r={r}
                  onReject={mayReject(r) ? () => open(r, 'reject') : null}
                  onApprove={mayApprove(r) ? () => open(r, 'approve') : null}
                />
              ))}
            </View>
          )}
        </DashPanel>
      </Page>

      <Sheet
        visible={decision !== null}
        title={approving ? 'Approve leave?' : 'Reject leave?'}
        hint={
          decision
            ? `${decision.row.employee} · ${decision.row.leaveType} · ${fmtRange(decision.row.from, decision.row.to)} · ${daysText(decision.row.days)}`
            : ''
        }
        action={decide.isPending ? 'Saving…' : approving ? 'Approve' : 'Reject'}
        actionVariant={approving ? 'primary' : 'danger'}
        disabled={decide.isPending || (!approving && !remark.trim())}
        onAction={() => decide.mutate()}
        onClose={() => (decide.isPending ? null : setDecision(null))}>
        <Field
          label={approving ? 'Remark (optional)' : 'Remark *'}
          value={remark}
          onChangeText={setRemark}
          multiline
          placeholder={approving ? 'Add a note for the employee' : 'Tell the employee why'}
        />
        <ErrorText>{error}</ErrorText>
      </Sheet>
    </>
  );
}

/** "Mon, 22 Dec" of a date-time the server sends in UTC, on the phone's own calendar. */
const dayOf = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : fmtDay(isoOf(d), { year: false });
};

const STEP_LOOK = {
  approved: { icon: 'checkmark-circle-outline', tone: 'green' },
  rejected: { icon: 'close-circle-outline', tone: 'red' },
  pending: { icon: 'time-outline', tone: 'gold' },
  skipped: { icon: 'remove-circle-outline', tone: null },
};

/**
 * First and final approval, each with its own outcome: who approved or rejected it ("you" for the viewer), when, and
 * their remark. A pending step says who it is pending with - "Pending from you" when the viewer can decide it now.
 * One approval finishes a step: whoever of its people approves first decides it for all of them.
 */
function StepLines({ steps, canAct }) {
  const c = useColors();
  let waitingShown = false;
  return (
    <View style={[styles.steps, { borderTopColor: c.border }]}>
      {steps.map((st) => {
        const look = STEP_LOOK[st.status] ?? STEP_LOOK.skipped;
        const ink = look.tone ? tone(c, look.tone)[0] : c.muted;
        const when = st.on ? dayOf(st.on) : '';
        let text;
        if (st.status === 'approved' || st.status === 'rejected') {
          const verb = st.status === 'approved' ? 'Approved' : 'Rejected';
          text = st.byYou ? `${verb} by you` : st.by ? `${verb} by ${st.by}` : verb;
        } else if (st.status === 'pending') {
          const people = namesText(st.pendingWith ?? []);
          if (waitingShown) text = people ? `Next: ${people}` : 'Waiting';
          else if (canAct) text = 'Pending from you';
          else text = people ? `Pending with ${people}` : 'Pending';
          waitingShown = true;
        } else {
          text = 'Not reached';
        }
        return (
          <View key={st.key || st.label} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <Ionicons name={look.icon} size={17} color={ink} style={{ marginTop: 1 }} />
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text style={{ color: c.text, fontSize: 13, fontWeight: '700' }}>{st.label}</Text>
                {when ? <Text style={{ color: c.muted, fontSize: 11.5 }}>{when}</Text> : null}
              </View>
              <Text style={{ color: ink, fontSize: 13 }}>{text}</Text>
              {st.remarks ? (
                <Text style={{ color: c.muted, fontSize: 12 }}>
                  {st.status === 'rejected' ? 'Reason' : 'Remark'}: <Text style={{ color: c.text }}>“{st.remarks}”</Text>
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function ApprovalCard({ r, onApprove, onReject }) {
  const c = useColors();
  const step = r.stage === 'hr' || r.level === 'hr' ? 'Final approval' : 'First approval';
  const hasSteps = (r.approvalSteps ?? []).length > 0;
  const closed = r.status !== 'Pending';
  return (
    <View style={[styles.card, { borderColor: c.border, backgroundColor: c.background }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={[styles.avatar, { backgroundColor: c.primarySoft }]}>
          <Text style={{ color: c.primary, fontWeight: '800', fontSize: 14 }}>{initials(r.employee || '?')}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ color: c.text, fontSize: 14.5, fontWeight: '700' }}>
            {r.employee || r.empCode || 'Employee'}
          </Text>
          <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
            {[r.empCode, r.designation, r.department].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Text style={{ color: c.muted, fontSize: 11, fontWeight: '600' }}>{r.id}</Text>
      </View>
      <View style={[styles.band, { backgroundColor: c.mutedBg }]}>
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>
          {r.leaveType} · {daysText(r.days)}
        </Text>
        <Text style={{ color: c.text, fontSize: 13 }}>{fmtRange(r.from, r.to)}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: c.muted, fontSize: 12 }}>Applied {fmtDay(r.appliedOn, { year: false })}</Text>
          {r.available !== null && !r.clubParts ? <Text style={{ color: c.muted, fontSize: 12 }}>Balance {r.available}</Text> : null}
        </View>
      </View>
      {r.clubParts ? (
        <ClubParts
          r={r}
          note={
            r.canApprove || r.canReject
              ? 'One decision covers all parts: approve or reject the whole leave.'
              : 'All parts are decided together.'
          }
        />
      ) : null}
      {r.description ? <Text style={{ color: c.text, fontSize: 13 }}>“{r.description}”</Text> : null}
      <FileChips files={r.files} />
      {hasSteps ? (
        <StepLines steps={r.approvalSteps} canAct={r.canApprove || r.canReject} />
      ) : closed && r.decisionReason ? (
        <Text style={{ color: c.muted, fontSize: 12.5 }}>
          Remark: <Text style={{ color: c.text }}>“{r.decisionReason}”</Text>
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {/* a closed request: its plain status, the steps above say who decided what */}
        <StatusPill status={r.status} label={hasSteps && closed ? undefined : r.statusLabel || undefined} />
        {/* the step lines above already say which step waits and for whom */}
        {hasSteps ? null : <Text style={{ color: c.muted, fontSize: 12 }}>{!closed ? step : r.statusNote || ''}</Text>}
      </View>
      {r.status === 'Pending' && (onApprove || onReject) ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {onReject ? (
            <View style={{ flex: 1 }}>
              <Button title="Reject" variant="outline" icon="close" onPress={onReject} />
            </View>
          ) : null}
          {onApprove ? (
            <View style={{ flex: 1 }}>
              <Button title="Approve" icon="checkmark" onPress={onApprove} />
            </View>
          ) : null}
        </View>
      ) : r.status === 'Pending' && r.actionMessage && !hasSteps ? (
        <Muted style={{ fontSize: 12 }}>{r.actionMessage}</Muted>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  band: { borderRadius: 12, padding: 10, gap: 3 },
  steps: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 9 },
});
