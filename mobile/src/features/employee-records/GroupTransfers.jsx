/** Web Employees → Transfers → "Transfer to Group Company" (TransfersTab GroupCompanyTransfers). */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { TRANSFERS } from '@/features/employees/screens';
import { useAccess } from '@/lib/access';
import { Badge, DateField, Header, ItemCard, Page, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { canOpen, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { getOrg, useActiveOrgId } from '@/web/features/organization/data/group-data';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import {
  assetsNeedingDisposition,
  carryForwardSnapshot,
  confirmGroupTransfer,
  raiseGroupTransfer,
  rejectGroupTransfer,
  transferableEmployees,
  transferDestinations,
  useGroupTransfers,
} from '@/web/features/platform/data/group-transfer-data';

const DISPOSITIONS = [
  { value: 'return', label: 'Return to source org' },
  { value: 'transfer-request', label: 'Release for re-issue at destination' },
  { value: 'retain-pending-decision', label: 'Retain — decide later' },
];
const orgName = (id) => getOrg(id)?.name ?? id;
const statusTone = (s) => (s === 'Confirmed' ? 'success' : s === 'Rejected' ? 'danger' : 'warning');

function NewTransfer({ orgId, me, onClose }) {
  const c = useColors();
  const [employeeId, setEmployeeId] = useState('');
  const [toOrgId, setToOrgId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [newDesignation, setNewDesignation] = useState('');
  const [reason, setReason] = useState('');
  const [dispositions, setDispositions] = useState({});

  const destinations = transferDestinations(orgId);
  const employees = transferableEmployees(orgId);
  const snapshot = employeeId ? carryForwardSnapshot(employeeId) : null;
  const assets = employeeId ? assetsNeedingDisposition(employeeId) : [];
  const valid =
    employeeId &&
    toOrgId &&
    effectiveDate &&
    newDesignation.trim() &&
    reason.trim() &&
    assets.every((a) => dispositions[a.id]);

  const submit = () => {
    raiseGroupTransfer({
      employeeId,
      toOrgId,
      fromOrgId: orgId,
      effectiveDate,
      newDesignation: newDesignation.trim(),
      reason: reason.trim(),
      assetDispositions: assets.map((a) => ({
        assetId: a.id,
        assetName: a.name,
        disposition: dispositions[a.id],
      })),
      raisedBy: me.id,
    });
    onClose();
    Alert.alert('Group transfer', 'Transfer request raised — pending the group Super Admin’s confirmation');
  };

  return (
    <Sheet
      visible
      title="Transfer to another Group company"
      hint="Destination must be within the same company group. Routed to the group Super Admin for confirmation."
      action="Submit for confirmation"
      disabled={!valid}
      onAction={submit}
      onClose={onClose}>
      <Select
        label="Employee *"
        value={employeeId}
        placeholder="Select employee"
        onChange={(v) => {
          setEmployeeId(v);
          setDispositions({});
        }}
        options={employees.map((e) => ({ value: e.id, label: `${e.name} · ${e.id}` }))}
      />
      {snapshot ? (
        <Card style={{ gap: 4 }}>
          <Muted style={{ fontSize: 12, fontWeight: '700', textTransform: 'uppercase' }}>
            Carried forward unchanged
          </Muted>
          <Text style={{ color: c.text, fontSize: 13 }}>Group Joining Date: {snapshot.groupJoiningDate}</Text>
          <Text style={{ color: c.text, fontSize: 13 }}>
            UAN: {snapshot.uan} · PF No.: {snapshot.pfNo}
          </Text>
        </Card>
      ) : null}
      <Select
        label="Destination company *"
        value={toOrgId}
        onChange={setToOrgId}
        placeholder={destinations.length ? 'Select destination' : 'No other companies in this group'}
        options={destinations.map((o) => ({ value: o.id, label: o.name }))}
      />
      <DateField label="Effective date *" value={effectiveDate} onChange={setEffectiveDate} />
      <Field
        label="New designation *"
        value={newDesignation}
        onChangeText={setNewDesignation}
        placeholder="e.g. Site Engineer"
      />
      <Field
        label="Reason for transfer *"
        value={reason}
        onChangeText={setReason}
        placeholder="Why is this transfer happening?"
        multiline
      />
      {assets.length > 0 ? (
        <>
          <Text style={{ color: c.text, fontWeight: '700' }}>Asset disposition *</Text>
          <Muted style={{ fontSize: 12 }}>
            Assets are organisation-scoped — decide what happens to each one currently issued to this employee.
          </Muted>
          {assets.map((a) => (
            <Select
              key={a.id}
              label={a.name}
              value={dispositions[a.id] ?? ''}
              placeholder="Choose disposition"
              onChange={(v) => setDispositions((p) => ({ ...p, [a.id]: v }))}
              options={DISPOSITIONS}
            />
          ))}
        </>
      ) : null}
    </Sheet>
  );
}

/** The whole record, in the web's sections. */
function Detail({ row: r, onClose }) {
  const c = useColors();
  const title = (t) => <Text style={{ color: c.text, fontWeight: '800', marginTop: 4 }}>{t}</Text>;
  return (
    <Sheet
      visible
      title={`${r.id} · ${r.employeeName}`}
      hint={`${orgName(r.fromOrgId)} → ${orgName(r.toOrgId)}`}
      onClose={onClose}>
      <View style={{ alignSelf: 'flex-start' }}>
        <Badge label={r.status} tone={statusTone(r.status)} />
      </View>
      <View>
        {title('Transfer')}
        <Row label="ID" value={r.id} />
        <Row label="Employee" value={r.employeeName} />
        <Row label="Employee ID" value={r.employeeId} />
        <Row label="From company" value={orgName(r.fromOrgId)} />
        <Row label="To company" value={orgName(r.toOrgId)} />
        <Row label="Effective Date" value={r.effectiveDate} />
        <Row label="New Designation" value={r.newDesignation} />
        <Row label="Reason" value={r.reason} />
        <Row label="Status" value={r.status} />
      </View>
      <View>
        {title('Request & decision')}
        <Row label="Raised On" value={r.raisedOn} />
        <Row label="Raised By" value={r.raisedBy} />
        {'decidedOn' in r ? <Row label="Decided On" value={r.decidedOn} /> : null}
        {'decidedBy' in r ? <Row label="Decided By" value={r.decidedBy} /> : null}
        {'decisionNote' in r ? <Row label="Decision Note" value={r.decisionNote} /> : null}
      </View>
      <View>
        {title('Assets')}
        <Muted style={{ fontSize: 12 }}>Asset dispositions</Muted>
        {r.assetDispositions?.length ? (
          r.assetDispositions.map((a) => (
            <Row key={a.assetId} label={`${a.assetName} (${a.assetId})`} value={a.disposition} />
          ))
        ) : (
          <Muted>—</Muted>
        )}
      </View>
    </Sheet>
  );
}

export default function GroupTransfersScreen() {
  const router = useRouter();
  const me = useCurrentUser();
  const { canScreen } = useAccess();
  const orgId = useActiveOrgId();
  const scopeMatch = useScopeMatch();
  const all = useGroupTransfers();
  // The group Super Admin confirms these, so they see every company's requests in their scope;
  // everyone else sees the moves that touch their own company.
  const requests =
    me.role === 'SuperAdmin'
      ? all.filter((r) => scopeMatch(r.fromOrgId) || scopeMatch(r.toOrgId))
      : all.filter((r) => r.fromOrgId === orgId || r.toOrgId === orgId);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [note, setNote] = useState('');
  // Web: "New Group Transfer" needs Create, confirm / reject need Approve on the Transfers screen.
  const canView = canScreen(TRANSFERS, 'View');
  const canCreate = canScreen(TRANSFERS, 'Create');
  const canConfirm = canScreen(TRANSFERS, 'Approve');

  const confirm = (r) => {
    confirmGroupTransfer(r.id, me.name, '');
    Alert.alert('Group transfer', `${r.employeeName} moves to ${orgName(r.toOrgId)}`);
  };
  const reject = () => {
    const r = rejecting;
    rejectGroupTransfer(r.id, me.name, note.trim());
    setRejecting(null);
    Alert.alert('Group transfer', `${r.id} rejected`);
  };

  if (!canOpen(me.role, '/org/employees') || !canView)
    return (
      <Page>
        <Header title="Group transfers" />
        <Muted>You do not have access to employee transfers.</Muted>
      </Page>
    );

  return (
    <Page>
      <Header title="Transfer to Group Company" />
      <ChipRow
        value="group"
        onChange={(v) => v === 'branch' && router.push('/admin/cases/transfers')}
        options={[
          { value: 'branch', label: 'Branch / Department / Manager / Project Transfers' },
          { value: 'group', label: 'Transfer to Group Company' },
        ]}
      />
      <Card>
        <Muted>
          Moves an employee to another company within the same group. Gratuity tenure and PF details carry forward
          automatically; the move needs the group Super Admin&apos;s confirmation since it spans two companies.
        </Muted>
        {canCreate ? <Button title="New Group Transfer" onPress={() => setOpen(true)} /> : null}
      </Card>

      {requests.length === 0 ? <Muted>No inter-company transfers raised yet.</Muted> : null}
      {requests.map((r) => (
        <ItemCard
          key={r.id}
          title={r.employeeName}
          badge={<Badge label={r.status} tone={statusTone(r.status)} />}
          onPress={() => setDetail(r)}
          lines={[
            `${r.id} · ${r.employeeId}`,
            `${orgName(r.fromOrgId)} → ${orgName(r.toOrgId)}`,
            `Effective ${r.effectiveDate}`,
          ]}>
          {canConfirm && r.status === 'Pending Confirmation' ? (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <View style={{ flex: 1 }}>
                <Button title="Confirm" onPress={() => confirm(r)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title="Reject"
                  variant="outline"
                  onPress={() => {
                    setNote('');
                    setRejecting(r);
                  }}
                />
              </View>
            </View>
          ) : (
            <Muted style={{ fontSize: 12 }}>{r.decidedBy ? `by ${r.decidedBy}` : '—'}</Muted>
          )}
        </ItemCard>
      ))}

      {open ? <NewTransfer orgId={orgId} me={me} onClose={() => setOpen(false)} /> : null}
      {detail ? <Detail row={all.find((r) => r.id === detail.id) ?? detail} onClose={() => setDetail(null)} /> : null}
      <Sheet
        visible={!!rejecting}
        title={`Reject ${rejecting?.id ?? ''}`}
        action="Reject"
        disabled={!note.trim()}
        onAction={reject}
        onClose={() => setRejecting(null)}>
        <Field label="Note to the raiser (required)" value={note} onChangeText={setNote} multiline />
      </Sheet>
    </Page>
  );
}
