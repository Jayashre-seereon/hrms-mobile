import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Heading, Wrap } from '@/features/ops/parts';
import { Button, Card, ErrorText, Field, Muted, Row } from '@/ui/components';
import { Badge, DateField, Header, ItemCard, Page, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { can } from '@/web/features/auth/data/auth-session';
import { EMPLOYEES } from '@/web/features/employees/data/employee-directory';
import {
  addSubstitute,
  directReports,
  endSubstitute,
  SUBSTITUTE_SCOPES,
  substituteStore,
  useManagerMap,
} from '@/web/features/organization/data/manager-data';

const tone = (status) => (status === 'Active' ? 'success' : 'muted');
const BLANK = { managerId: '', substituteId: '', from: '', to: '', reason: '' };

/** Delegate manager duties (web: Roles & Permissions → Substitute Management). */
function Substitutes({ me }) {
  const rows = substituteStore.use();
  const canManage = can(me.role, 'role.manage');
  const map = useManagerMap();
  const managers = useMemo(
    () =>
      EMPLOYEES.map((e) => ({ id: e.id, name: e.name, reports: directReports(map, e.id).length })).filter(
        (e) => e.reports > 0,
      ),
    [map],
  );
  const [detail, setDetail] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(BLANK);
  // Like the web dialog, the chosen duties are kept for the next assignment.
  const [scope, setScope] = useState('All Manager Duties');
  const { managerId, substituteId, from, to, reason } = form;
  const patch = (next) => setForm((f) => ({ ...f, ...next }));

  const windowInvalid = Boolean(from) && Boolean(to) && to < from;
  // One substitute per manager at a time — a second active cover over the same dates would leave approvals ambiguous.
  const overlapping =
    managerId && from && to
      ? rows.find((s) => s.status === 'Active' && s.managerId === managerId && !(to < s.from || from > s.to))
      : null;
  const valid =
    managerId && substituteId && from && to && !windowInvalid && !overlapping && managerId !== substituteId;

  const submit = () => {
    const m = EMPLOYEES.find((e) => e.id === managerId);
    const s = EMPLOYEES.find((e) => e.id === substituteId);
    addSubstitute({
      managerId,
      manager: m.name,
      substituteId,
      substitute: s.name,
      scope,
      from,
      to,
      reason: reason.trim(),
    });
    setOpen(false);
    setForm(BLANK);
    Alert.alert('Substitute Management', `${s.name} will cover for ${m.name}`);
  };
  const end = (s) => {
    endSubstitute(s.id);
    Alert.alert('Substitute Management', 'Substitute assignment ended');
  };

  return (
    <Page>
      <Header title="Substitute Management" />
      <Card style={{ gap: 10 }}>
        <View style={{ gap: 2 }}>
          <Heading>Substitute Assignments</Heading>
          <Muted style={{ fontSize: 12 }}>
            Delegate manager duties — approvals and reviews — while a manager is away
          </Muted>
        </View>
        <Button title="Assign Substitute" disabled={!canManage} onPress={() => setOpen(true)} />
      </Card>

      {rows.length === 0 ? <Muted>No substitutes assigned.</Muted> : null}
      {rows.map((s) => (
        <ItemCard
          key={s.id}
          title={`${s.substitute} for ${s.manager}`}
          badge={<Badge label={s.status} tone={tone(s.status)} />}
          lines={[s.id, `${s.from} → ${s.to}`, s.reason]}
          onPress={() => setDetail(s)}>
          <View style={{ gap: 8, marginTop: 4 }}>
            <Wrap gap={6}>
              <Badge label={s.scope} tone="primary" />
            </Wrap>
            {s.status === 'Active' && canManage ? (
              <Button title="End now" variant="outline" onPress={() => end(s)} />
            ) : null}
          </View>
        </ItemCard>
      ))}

      <Sheet
        visible={open}
        title="Assign a substitute manager"
        hint="The substitute sees the manager's team and duties in their employee portal."
        action="Assign"
        disabled={!valid}
        onAction={submit}
        onClose={() => setOpen(false)}>
        <Select
          label="Manager *"
          placeholder="Select manager"
          value={managerId}
          onChange={(v) => patch({ managerId: v })}
          options={managers.map((m) => ({ value: m.id, label: `${m.name} · ${m.reports} reports` }))}
        />
        <Select
          label="Substitute *"
          placeholder="Select employee"
          value={substituteId}
          onChange={(v) => patch({ substituteId: v })}
          options={EMPLOYEES.filter((e) => e.id !== managerId).map((e) => ({ value: e.id, label: e.name }))}
        />
        <Select
          label="Delegated duties"
          value={scope}
          onChange={setScope}
          options={SUBSTITUTE_SCOPES.map((s) => ({ value: s, label: s }))}
        />
        <DateField label="From *" value={from} onChange={(v) => patch({ from: v })} />
        <DateField
          label="To *"
          value={to}
          onChange={(v) => patch({ to: v })}
          minimumDate={from ? new Date(`${from}T00:00:00`) : undefined}
        />
        {windowInvalid ? <ErrorText>&quot;To&quot; must be on or after &quot;From&quot;.</ErrorText> : null}
        {overlapping ? (
          <ErrorText>
            {overlapping.substitute} already covers this manager {overlapping.from} → {overlapping.to} ({overlapping.id}
            ). End it first or pick other dates.
          </ErrorText>
        ) : null}
        <Field label="Reason" value={reason} onChangeText={(v) => patch({ reason: v })} multiline />
      </Sheet>

      <Sheet
        visible={detail !== null}
        title={detail ? `${detail.id} · ${detail.substitute} for ${detail.manager}` : ''}
        hint={detail ? `${detail.scope} · ${detail.from} → ${detail.to}` : ''}
        onClose={() => setDetail(null)}>
        {detail ? (
          <>
            <Wrap>
              <Badge label={detail.status} tone={tone(detail.status)} />
            </Wrap>
            <View>
              <Heading style={{ fontSize: 13 }}>Assignment</Heading>
              <Row label="ID" value={detail.id} />
              <Row label="Manager" value={detail.manager} />
              <Row label="Manager ID" value={detail.managerId} />
              <Row label="Substitute" value={detail.substitute} />
              <Row label="Substitute ID" value={detail.substituteId} />
              <Row label="Status" value={detail.status} />
            </View>
            <View>
              <Heading style={{ fontSize: 13 }}>Scope & period</Heading>
              <Row label="Delegated duties" value={detail.scope} />
              <Row label="From date" value={detail.from} />
              <Row label="To date" value={detail.to} />
              <Row label="Reason" value={detail.reason} />
            </View>
          </>
        ) : null}
      </Sheet>
    </Page>
  );
}

export default function SubstitutesScreen() {
  const page = useOrgPage('/org/roles');
  return (
    <Gate page={page} title="Substitute Management">
      <Substitutes me={page.user} />
    </Gate>
  );
}
