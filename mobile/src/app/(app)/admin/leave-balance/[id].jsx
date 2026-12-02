import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Gate, Notice } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { LEAVE_BALANCE_SCREEN, useVisibleEmployees } from '@/features/ops/leave';
import { useScreenAccess } from '@/lib/access';
import { FileChips, Heading, Section, Wrap } from '@/features/ops/parts';
import { Button, Card, Muted } from '@/ui/components';
import { Progress, StatTile } from '@/ui/dashboard';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { leaveBalances, useLeaveApplications } from '@/web/features/leave/data/leave-engine';
import { useCompOffBalance, useCompOffLedgerOf } from '@/web/features/travel/data/compoff-data';
import { exportReportPdf } from '@/web/lib/export-utils';

const statusTone = (s) => (s === 'Approved' ? 'success' : s === 'Rejected' ? 'danger' : 'warning');
const FILTERS = ['Approved', 'Pending', 'Rejected', 'Cancelled'];
const small = { fontSize: 12 };

/** One application in the leave ledger. */
function Application({ a }) {
  const documents = a.documents ?? (a.attachment ? [a.attachment] : []);
  return (
    <Card style={{ gap: 4 }}>
      <Wrap gap={6} style={{ alignItems: 'center' }}>
        <Heading style={{ fontSize: 14 }}>{a.leaveType}</Heading>
        <Badge label={a.status} tone={statusTone(a.status)} />
        <Muted style={small}>{a.id}</Muted>
      </Wrap>
      <Muted style={small}>
        {a.from} → {a.to} · {a.days} day{a.days === 1 ? '' : 's'}
        {a.dayPart && a.dayPart !== 'Full day' ? ` (${a.dayPart})` : ''}
        {a.appliedOn ? ` · applied ${a.appliedOn}` : ''}
        {a.appliedBy ? ` by ${a.appliedBy}` : ''}
      </Muted>
      <Muted>
        {a.reasonCategory ? `${a.reasonCategory} — ` : ''}
        {a.description}
      </Muted>
      <FileChips names={documents} context={`${a.leaveType} · ${a.id}`} />
      {a.handoverTo ? (
        <Muted style={small}>
          Handover to {a.handoverTo}
          {a.handoverNotes ? ` — ${a.handoverNotes}` : ''}
        </Muted>
      ) : null}
      {a.approvalChain ? (
        <Muted style={small}>
          Chain {a.approvalChain}
          {a.status === 'Pending' ? ` · at step ${(a.chainStep ?? 0) + 1}` : ''}
        </Muted>
      ) : null}
      {a.chainLog?.map((l, i) => (
        <Muted key={i} style={small}>
          ✓ {l.step} · {l.by} · {l.on}
          {l.note ? ` — ${l.note}` : ''}
        </Muted>
      ))}
      {a.decidedBy && !a.chainLog?.length ? (
        <Muted style={small}>
          {a.status} by {a.decidedBy}
          {a.decidedOn ? ` on ${a.decidedOn}` : ''}
          {a.decisionReason ? ` — ${a.decisionReason}` : ''}
        </Muted>
      ) : null}
    </Card>
  );
}

/** An employee's leave record (web: LeavePieces → EmployeeLeaveSheet). */
function Record({ id }) {
  const emp = useVisibleEmployees().find((e) => e.id === id);
  const [apps] = useLeaveApplications();
  const compOff = useCompOffLedgerOf(id);
  // Same balance rule as the employee's comp-off card (expired credits excluded).
  const compOffBal = useCompOffBalance(id);
  const [filter, setFilter] = useState('all');
  if (!emp) return <Notice title="Leave record" text="This employee is not in your team or the current scope." />;
  const balances = leaveBalances(id, apps);
  const mine = apps.filter((a) => a.empId === id).sort((a, b) => (a.from < b.from ? 1 : -1));
  const rows = mine.filter((a) => filter === 'all' || a.status === filter);
  const taken = mine.filter((a) => a.status === 'Approved').reduce((s, a) => s + a.days, 0);
  const finite = (b) => Number.isFinite(b.entitled) && b.entitled > 0;

  const pdf = () =>
    exportReportPdf({
      title: `Leave record — ${emp.name}`,
      subtitle: `${emp.id} · ${emp.dept} · ${new Date().toLocaleDateString('en-IN')}`,
      summary: balances.filter(finite).map((b) => ({ label: b.type, value: `${b.available} / ${b.entitled}` })),
      columns: ['Ref', 'Type', 'From', 'To', 'Days', 'Day part', 'Reason', 'Status', 'Decided by', 'Documents'],
      rows: mine.map((a) => [
        a.id,
        a.leaveType,
        a.from,
        a.to,
        a.days,
        a.dayPart ?? 'Full day',
        a.description,
        a.status,
        a.decidedBy ?? '—',
        (a.documents ?? (a.attachment ? [a.attachment] : [])).join(', ') || '—',
      ]),
    });

  return (
    <Page>
      <Header title="Leave record" />
      <Card style={{ gap: 4 }}>
        <Heading>{emp.name} — leave record</Heading>
        <Muted>
          {emp.id} · {emp.role} · {emp.dept} · {emp.branch}
        </Muted>
      </Card>
      <Wrap gap={10}>
        <StatTile icon="checkmark-circle-outline" label="Days taken (approved)" value={taken} />
        <StatTile
          icon="hourglass-outline"
          label="Pending requests"
          value={mine.filter((a) => a.status === 'Pending').length}
          tone="gold"
        />
        <StatTile
          icon="close-circle-outline"
          label="Rejected"
          value={mine.filter((a) => a.status === 'Rejected').length}
          tone="danger"
        />
        <StatTile icon="repeat-outline" label="Comp-off balance" value={compOffBal.available} tone="info" />
      </Wrap>

      <Section title="Balances (leave year, credited to date)">
        {balances.map((b) => (
          <View key={b.type} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Heading style={{ fontSize: 13, flexShrink: 1 }}>{b.type}</Heading>
              <Muted style={small}>{finite(b) ? `${b.available} of ${b.entitled} left` : `${b.used} used`}</Muted>
            </View>
            {finite(b) ? <Progress value={Math.min(1, b.used / b.entitled)} /> : null}
            <Muted style={{ fontSize: 11 }}>
              {b.used} used · {b.pending} pending
            </Muted>
          </View>
        ))}
      </Section>

      <Heading>Leave ledger</Heading>
      <Select
        label="Status"
        value={filter}
        onChange={setFilter}
        options={[{ value: 'all', label: 'All' }, ...FILTERS.map((s) => ({ value: s, label: s }))]}
      />
      <Button title="PDF" variant="outline" onPress={pdf} />
      {rows.length === 0 ? (
        <Muted>
          No leave applications raised yet.
          {balances.some((b) => b.used > 0)
            ? ` Migrated usage before go-live: ${balances
                .filter((b) => b.used > 0)
                .map((b) => `${b.type} ${b.used}`)
                .join(', ')}.`
            : ''}
        </Muted>
      ) : null}
      {rows.map((a) => (
        <Application key={a.id} a={a} />
      ))}

      {compOff.length > 0 ? (
        <Section title="Comp-off ledger">
          {compOff.map((entry) => (
            <View key={entry.id} style={{ gap: 2 }}>
              <Muted style={small}>
                {entry.createdOn} · {entry.reason}
              </Muted>
              <Wrap gap={6}>
                <Badge
                  label={`${entry.type} ${entry.days} d${entry.expiresOn ? ` · expires ${entry.expiresOn}` : ''}`}
                  tone="muted"
                />
              </Wrap>
            </View>
          ))}
        </Section>
      ) : null}
    </Page>
  );
}

export default function LeaveRecordScreen() {
  const { id } = useLocalSearchParams();
  const page = useOrgPage('/org/leave', 'leave');
  const canView = useScreenAccess(LEAVE_BALANCE_SCREEN).can('View');
  return (
    <Gate page={page} title="Leave record" allow={canView}>
      <Record id={String(id)} />
    </Gate>
  );
}
