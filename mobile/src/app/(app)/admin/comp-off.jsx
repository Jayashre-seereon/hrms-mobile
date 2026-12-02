import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Actions, Heading, Wrap } from '@/features/ops/parts';
import { useScreenAccess } from '@/lib/access';
import { Card, Field, Muted, Row } from '@/ui/components';
import { StatTile } from '@/ui/dashboard';
import { Badge, Header, ItemCard, Page, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { canActOn } from '@/web/features/administration/data/approval-chain';
import { allUsers, can, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import {
  compOffBalance,
  decideCompOffRedemption,
  useCompOffLedger,
  useCompOffRedemptions,
} from '@/web/features/travel/data/compoff-data';

const tone = (status) =>
  ({ 'Pending Approval': 'warning', Pending: 'warning', Approved: 'success', Rejected: 'danger' })[status] ?? 'muted';
const say = (message) => Alert.alert('Comp-off', message);

/** Comp-off redemption queue and balances (web: Leave Management → Comp-off). */
/** Role permission screen of the Comp-off tab (web LeaveView / CompOffApprovalsTab). */
const COMP_OFF_SCREEN = 'leave.leave.comp-off-approvals';

function CompOff() {
  const me = useCurrentUser();
  // Web CompOffApprovalsTab: Approve and Reject are separate grants.
  const compOffAccess = useScreenAccess(COMP_OFF_SCREEN);
  const canApprove = compOffAccess.can('Approve');
  const canReject = compOffAccess.can('Reject');
  // All users of the entity (seeded roster + new hires / invited users), not just the seed list.
  const inScope = useScopeMatch();
  const orgUsers = allUsers().filter((u) => inScope(u.orgId, null, u.branch));
  const orgEmployeeIds = new Set(orgUsers.map((u) => u.id));
  // Without `compoff.viewAll` (Managers) only the requests routed to you are listed.
  const viewAll = can(me.role, 'compoff.viewAll');
  const redemptions = useCompOffRedemptions().filter(
    (r) => orgEmployeeIds.has(r.employeeId) && (viewAll || r.chain.some((s) => s.approverId === me.id)),
  );
  const ledger = useCompOffLedger().filter(
    (e) => orgEmployeeIds.has(e.employeeId) && (viewAll || redemptions.some((r) => r.employeeId === e.employeeId)),
  );
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [detail, setDetail] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [note, setNote] = useState('');

  const mayDecide = (r) =>
    r.status === 'Pending Approval' && r.employeeId !== me.id && canActOn(r.chain, me.id, me.role, r.employeeId);
  const pendingMine = redemptions.filter(mayDecide).length;
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const creditedThisMonth = ledger
    .filter((e) => e.type === 'Credit' && e.createdOn.slice(0, 7) === month)
    .reduce((s, e) => s + e.days, 0);
  const filtered = redemptions.filter(
    (r) =>
      [r.id, r.employeeName, r.reason].join(' ').toLowerCase().includes(q.toLowerCase()) &&
      (statusFilter === 'all' || r.status === statusFilter),
  );
  const balances = orgUsers
    .filter((u) => viewAll || (orgEmployeeIds.has(u.id) && ledger.some((e) => e.employeeId === u.id)))
    .map((u) => ({ u, bal: compOffBalance(u.id) }))
    .filter(({ bal }) => bal.earned !== 0 || bal.redeemed !== 0);

  const approve = (r) => {
    try {
      decideCompOffRedemption(r.id, me.id, 'Approved');
      say('Approved');
    } catch (e) {
      say(e.message);
    }
  };
  const reject = () => {
    const reason = note.trim();
    if (!reason) return say('A reason is required to reject.');
    try {
      decideCompOffRedemption(rejecting.id, me.id, 'Rejected', reason);
      setRejecting(null);
      say('Rejected');
    } catch (e) {
      say(e.message);
    }
  };
  const detailBalance = detail ? compOffBalance(detail.id) : null;
  const entries = detail ? ledger.filter((e) => e.employeeId === detail.id) : [];

  return (
    <Page>
      <Header title="Comp-off" />
      <Wrap gap={10}>
        <StatTile icon="hourglass-outline" label="Pending my approval" value={pendingMine} tone="gold" />
        <StatTile icon="add-circle-outline" label="Auto-credited this month" value={`${creditedThisMonth} days`} />
        <StatTile icon="repeat-outline" label="Total redemptions" value={redemptions.length} tone="info" />
        <StatTile icon="list-outline" label="Ledger entries" value={ledger.length} />
      </Wrap>

      <View style={{ gap: 2 }}>
        <Heading>Redemption requests</Heading>
        <Muted style={{ fontSize: 12 }}>— every organization-wide request, regardless of which HOD it routes to.</Muted>
      </View>
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Search employee or reason…" />
      <Select
        label="Status"
        value={statusFilter}
        onChange={setStatusFilter}
        options={[
          { value: 'all', label: 'All statuses' },
          ...['Pending Approval', 'Approved', 'Rejected'].map((s) => ({ value: s, label: s })),
        ]}
      />
      {filtered.length === 0 ? <Muted>No comp-off redemption requests yet.</Muted> : null}
      {filtered.map((r) => (
        <ItemCard
          key={r.id}
          title={r.employeeName}
          badge={<Badge label={r.status} tone={tone(r.status)} />}
          lines={[
            `${r.id} · ${r.fromDate} → ${r.toDate} · ${r.days} day(s) · raised ${r.raisedOn} · balance ${compOffBalance(r.employeeId).available} available`,
            r.reason,
          ]}>
          <View style={{ gap: 8, marginTop: 6 }}>
            <Wrap gap={6}>
              {r.chain.map((s, i) => (
                <Badge key={i} label={`${s.label}: ${s.approverName} · ${s.status}`} tone={tone(s.status)} />
              ))}
            </Wrap>
            {mayDecide(r) && (canApprove || canReject) ? (
              <Actions
                actions={[
                  canApprove && { title: 'Approve', variant: 'primary', onPress: () => approve(r) },
                  canReject && {
                    title: 'Reject',
                    onPress: () => {
                      setNote('');
                      setRejecting(r);
                    },
                  },
                ]}
              />
            ) : null}
          </View>
        </ItemCard>
      ))}

      <Heading>Balances across the organisation</Heading>
      {balances.length === 0 ? <Muted>No comp-off balances yet.</Muted> : null}
      {balances.map(({ u, bal }) => (
        <Pressable key={u.id} onPress={() => setDetail(u)} accessibilityLabel={`${u.name} comp-off balance`}>
          <Card style={{ gap: 0 }}>
            <Heading style={{ fontSize: 14 }}>{u.name}</Heading>
            <Row label="Earned" value={bal.earned} />
            <Row label="Redeemed" value={bal.redeemed} />
            <Row label="Available" value={bal.available} />
          </Card>
        </Pressable>
      ))}

      <Sheet
        visible={rejecting !== null}
        title="Reason for rejecting this comp-off redemption?"
        hint={rejecting ? `${rejecting.id} · ${rejecting.employeeName}` : ''}
        action="Reject"
        onAction={reject}
        onClose={() => setRejecting(null)}>
        <Field label="Reason" value={note} onChangeText={setNote} multiline />
      </Sheet>
      <Sheet
        visible={detail !== null}
        title={detail?.name ?? ''}
        hint={detail ? `${detail.id} · ${detail.designation} · ${detail.dept}` : ''}
        onClose={() => setDetail(null)}>
        {detail ? (
          <>
            <Wrap>
              <Badge label={`${detailBalance.available} day(s) available`} tone="primary" />
            </Wrap>
            <View>
              <Heading style={{ fontSize: 13 }}>Employee</Heading>
              <Row label="Name" value={detail.name} />
              <Row label="Employee ID" value={detail.id} />
              <Row label="Designation" value={detail.designation} />
              <Row label="Department" value={detail.dept} />
              <Row label="Branch" value={detail.branch} />
            </View>
            <View>
              <Heading style={{ fontSize: 13 }}>Comp-off balance</Heading>
              <Row label="Earned (days)" value={detailBalance.earned} />
              <Row label="Redeemed (days)" value={detailBalance.redeemed} />
              <Row label="Available (days)" value={detailBalance.available} />
            </View>
            <View style={{ gap: 8 }}>
              <Heading style={{ fontSize: 13 }}>Ledger entries</Heading>
              {entries.length === 0 ? <Muted>—</Muted> : null}
              {entries.map((e) => (
                <ItemCard
                  key={e.id}
                  title={`${e.id} · ${e.days} day(s)`}
                  badge={<Badge label={e.type} tone={e.type === 'Credit' ? 'success' : 'warning'} />}
                  lines={[e.reason, `Created on ${e.createdOn}${e.expiresOn ? ` · expires on ${e.expiresOn}` : ''}`]}
                />
              ))}
            </View>
          </>
        ) : null}
      </Sheet>
    </Page>
  );
}

export default function CompOffApprovalsScreen() {
  const page = useOrgPage('/org/leave', 'leave');
  // Web LeaveView: the Comp-off tab needs View on its screen.
  const canView = useScreenAccess(COMP_OFF_SCREEN).can('View');
  return (
    <Gate page={page} title="Comp-off" allow={canView}>
      <CompOff />
    </Gate>
  );
}
