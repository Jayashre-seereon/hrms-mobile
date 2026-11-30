/** Web EmployeeLeaveSheet: balances, leave ledger with approval trail and the comp-off ledger of one employee. */
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, ItemCard } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { findEmployee } from '@/web/features/employees/data/employee-directory';
import { leaveBalances, useLeaveApplications } from '@/web/features/leave/data/leave-engine';
import { useCompOffBalance, useCompOffLedgerOf } from '@/web/features/travel/data/compoff-data';
import { exportReportPdf } from '@/web/lib/export-utils';
import { Meter, StatGrid } from './parts';

const FILTERS = ['all', 'Approved', 'Pending', 'Rejected', 'Cancelled'].map((v) => ({
  value: v,
  label: v === 'all' ? 'All' : v,
}));
const tone = (s) =>
  s === 'Approved' ? 'success' : s === 'Rejected' ? 'danger' : s === 'Cancelled' ? 'muted' : 'warning';
const docsOf = (a) => a.documents ?? (a.attachment ? [a.attachment] : []);

function LedgerEntry({ a }) {
  const docs = docsOf(a);
  return (
    <ItemCard
      title={a.leaveType}
      badge={<Badge label={a.status} tone={tone(a.status)} />}
      lines={[
        a.id,
        `${a.from} → ${a.to} · ${a.days} day${a.days === 1 ? '' : 's'}${a.dayPart && a.dayPart !== 'Full day' ? ` (${a.dayPart})` : ''}${a.appliedOn ? ` · applied ${a.appliedOn}` : ''}${a.appliedBy ? ` by ${a.appliedBy}` : ''}`,
        `${a.reasonCategory ? `${a.reasonCategory} — ` : ''}${a.description ?? ''}`,
        docs.length ? `Documents: ${docs.join(', ')}` : null,
        a.handoverTo ? `Handover to ${a.handoverTo}${a.handoverNotes ? ` — ${a.handoverNotes}` : ''}` : null,
        a.approvalChain
          ? `Chain ${a.approvalChain}${a.status === 'Pending' ? ` · at step ${(a.chainStep ?? 0) + 1}` : ''}`
          : null,
        ...(a.chainLog ?? []).map((l) => `✓ ${l.step} · ${l.by} · ${l.on}${l.note ? ` — ${l.note}` : ''}`),
        a.decidedBy && !a.chainLog?.length
          ? `${a.status} by ${a.decidedBy}${a.decidedOn ? ` on ${a.decidedOn}` : ''}${a.decisionReason ? ` — ${a.decisionReason}` : ''}`
          : null,
      ]}
    />
  );
}

export default function LeaveRecordSheet({ empId, visible, onClose }) {
  const c = useColors();
  const [apps] = useLeaveApplications();
  const compOff = useCompOffLedgerOf(empId);
  // Same balance rule as the employee's comp-off card (expired credits excluded).
  const compOffBal = useCompOffBalance(empId);
  const emp = findEmployee(empId);
  const [filter, setFilter] = useState('all');
  const balances = visible && emp ? leaveBalances(empId, apps) : [];
  const mine = apps.filter((a) => a.empId === empId).sort((a, b) => (a.from < b.from ? 1 : -1));
  const rows = mine.filter((a) => filter === 'all' || a.status === filter);
  const taken = mine.filter((a) => a.status === 'Approved').reduce((s, a) => s + a.days, 0);
  const limited = (b) => Number.isFinite(b.entitled) && b.entitled > 0;

  const exportPdf = () =>
    exportReportPdf({
      title: `Leave record — ${emp.name}`,
      subtitle: `${emp.id} · ${emp.dept} · ${new Date().toLocaleDateString('en-IN')}`,
      summary: balances.filter(limited).map((b) => ({ label: b.type, value: `${b.available} / ${b.entitled}` })),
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
        docsOf(a).join(', ') || '—',
      ]),
    });

  return (
    <Sheet
      visible={visible}
      title={emp ? `${emp.name} — leave record` : 'Leave record'}
      hint={emp ? `${emp.id} · ${emp.role} · ${emp.dept} · ${emp.branch}` : undefined}
      onClose={onClose}>
      {!emp ? (
        <Muted>No leave record is held for this employee.</Muted>
      ) : (
        <>
          <StatGrid
            items={[
              { icon: 'checkmark-circle-outline', label: 'Days taken (approved)', value: taken },
              {
                icon: 'hourglass-outline',
                label: 'Pending requests',
                value: mine.filter((a) => a.status === 'Pending').length,
              },
              {
                icon: 'close-circle-outline',
                label: 'Rejected',
                value: mine.filter((a) => a.status === 'Rejected').length,
              },
              { icon: 'swap-horizontal-outline', label: 'Comp-off balance', value: compOffBal.available },
            ]}
          />
          <Text style={{ color: c.text, fontWeight: '800' }}>Balances (leave year, credited to date)</Text>
          {balances.map((b) => (
            <Card key={b.type}>
              {limited(b) ? (
                <Meter
                  label={b.type}
                  right={`${b.available} of ${b.entitled} left`}
                  percent={Math.min(100, (b.used / b.entitled) * 100)}
                  note={`${b.used} used · ${b.pending} pending`}
                />
              ) : (
                <View style={{ gap: 4 }}>
                  <Text style={{ color: c.text, fontWeight: '600' }}>{b.type}</Text>
                  <Muted style={{ fontSize: 12 }}>
                    {b.used} used · {b.pending} pending
                  </Muted>
                </View>
              )}
            </Card>
          ))}

          <Text style={{ color: c.text, fontWeight: '800' }}>Leave ledger</Text>
          <ChipRow value={filter} onChange={setFilter} options={FILTERS} />
          <Button title="PDF" variant="outline" onPress={exportPdf} />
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
            <LedgerEntry key={a.id} a={a} />
          ))}

          {compOff.length > 0 ? (
            <>
              <Text style={{ color: c.text, fontWeight: '800' }}>Comp-off ledger</Text>
              {compOff.map((x) => (
                <ItemCard
                  key={x.id}
                  title={x.reason}
                  lines={[x.createdOn, `${x.type} ${x.days} d${x.expiresOn ? ` · expires ${x.expiresOn}` : ''}`]}
                />
              ))}
            </>
          ) : null}
        </>
      )}
    </Sheet>
  );
}
