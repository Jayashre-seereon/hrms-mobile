import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useScopedIds, useWebAccess } from '@/features/finance/access';
import {
  approve,
  billCount,
  claimNote,
  claimTone,
  exportClaimsCsv,
  exportClaimsPdf,
  fileCount,
  stageTone,
} from '@/features/finance/claims';
import { InsuranceTab } from '@/features/finance/InsuranceTab';
import { Buttons, Heading, NoAccess, opt, Tiles, Wrap } from '@/features/finance/parts';
import { useScreenAccess, useVisibleTabs } from '@/lib/access';
import { Button, Card, Field, Muted } from '@/ui/components';
import { StatTile } from '@/ui/dashboard';
import { Badge, Header, ItemCard, Page, Segments, Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { canActionClaim, claimPayable, reimbursementStore } from '@/web/features/finance/data/claims-data';
import { inr } from '@/web/lib/store';

function OrgClaims() {
  const router = useRouter();
  const me = useCurrentUser();
  const scopedIds = useScopedIds();
  // Web ClaimsView: each tab follows its own screen; approve / reject / export are separate grants.
  const claimAccess = useScreenAccess('payroll.claims.reimbursements');
  const canApproveClaim = claimAccess.can('Approve');
  const canRejectClaim = claimAccess.can('Reject');
  const canExportClaims = claimAccess.can('Export');
  const tabs = useVisibleTabs([
    { value: 'claims', screen: 'payroll.claims.reimbursements' },
    { value: 'insurance', screen: 'employee.employee-management.employee-insurance' },
  ]);
  // Tenant scope — claims raised by employees of the active company.
  const rows = reimbursementStore.use().filter((r) => scopedIds.has(r.empId));
  const [picked, setTab] = useState('claims');
  const tab = tabs.pick(picked);
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [q, setQ] = useState('');

  const categories = [...new Set(rows.map((r) => r.category))];
  const filtered = rows.filter(
    (r) =>
      (status === 'all' || r.status === status) &&
      (category === 'all' || r.category === category) &&
      (!q ||
        `${r.name} ${r.employee} ${r.id} ${r.purpose ?? ''} ${r.client ?? ''}`.toLowerCase().includes(q.toLowerCase())),
  );
  const pending = rows.filter((r) => r.status === 'Submitted');
  const totalPending = pending.reduce((s, r) => s + r.amount, 0);
  const settled = rows.filter((r) => r.status === 'Paid').reduce((s, r) => s + r.amount, 0);
  const myQueue = rows.filter((r) => canActionClaim(me, r));
  const open = (id) => router.push(`/admin/claims/${encodeURIComponent(id)}`);

  return (
    <Page>
      <Header title="Claims & Insurance" />
      <Heading style={{ fontSize: 19 }}>Claims & Reimbursements</Heading>
      <Muted>
        Settle employee expense claims and manage the insurance policies assigned to your people. Tap any claim to see
        exactly what the employee submitted — purpose, bills, attachments and the approval trail.
      </Muted>
      <Tiles>
        <StatTile icon="receipt-outline" label="Pending claims" value={pending.length} />
        <StatTile icon="wallet-outline" label="Awaiting approval" value={inr(totalPending)} tone="gold" />
        <StatTile icon="eye-outline" label="In my queue" value={myQueue.length} tone="info" />
        <StatTile icon="checkmark-outline" label="Settled this year" value={inr(settled)} />
      </Tiles>
      {tabs.list.length ? (
        <Segments
          value={tab}
          onChange={setTab}
          options={[
            { value: 'claims', label: 'Reimbursement Claims' },
            { value: 'insurance', label: 'Employee Insurance' },
          ].filter((o) => tabs.has(o.value))}
        />
      ) : null}
      {tab === 'insurance' ? (
        <InsuranceTab />
      ) : tab !== 'claims' ? (
        <Card>
          <Muted>You do not have access to reimbursement claims or employee insurance.</Muted>
        </Card>
      ) : (
        <>
          <Field label="Search" value={q} onChangeText={setQ} placeholder="Claim, employee, purpose, client…" />
          <Select
            label="Status"
            value={status}
            onChange={setStatus}
            options={[{ value: 'all', label: 'All statuses' }, ...opt(['Submitted', 'Approved', 'Rejected', 'Paid'])]}
          />
          <Select
            label="Category"
            value={category}
            onChange={setCategory}
            options={[{ value: 'all', label: 'All categories' }, ...opt(categories)]}
          />
          {canExportClaims ? (
            <Buttons>
              <Button title="CSV" variant="outline" onPress={() => exportClaimsCsv(filtered)} />
              <Button
                title="Export PDF"
                variant="outline"
                onPress={() => exportClaimsPdf(filtered, { status, category, totalPending, settled })}
              />
            </Buttons>
          ) : null}
          {filtered.map((r) => (
            <ItemCard
              key={r.id}
              title={r.name}
              badge={<Badge label={r.status} tone={claimTone(r.status)} />}
              onPress={() => open(r.id)}
              lines={[
                `${r.id} · ${r.date} · ${r.type}`,
                [r.employee, r.department, r.branch].filter(Boolean).join(' · '),
                r.purpose ?? r.description,
                `${inr(r.amount)}${r.advanceAdjusted ? ` · net ${inr(claimPayable(r))}` : ''} · ${billCount(r)} bill(s) · ${fileCount(r)} file(s)`,
                r.remarks,
              ]}>
              <View style={{ gap: 8, marginTop: 6 }}>
                <Wrap>
                  <Badge label={r.category} tone="primary" />
                  <Badge label={r.currentStage} tone={stageTone(r.currentStage, r.status)} />
                </Wrap>
                {canActionClaim(me, r) && (canApproveClaim || canRejectClaim) ? (
                  <Buttons>
                    <Button title="View" variant="outline" onPress={() => open(r.id)} />
                    {canRejectClaim ? <Button title="Reject" variant="outline" onPress={() => open(r.id)} /> : null}
                    {canApproveClaim ? (
                      <Button
                        title={r.currentStage === 'Accounts' ? 'Process Payment' : 'Approve'}
                        onPress={() => approve(me, r, '')}
                      />
                    ) : null}
                  </Buttons>
                ) : (
                  <Muted style={{ fontSize: 12 }}>{claimNote(r, me)}</Muted>
                )}
              </View>
            </ItemCard>
          ))}
          {filtered.length ? null : (
            <Card>
              <Muted>No claims here.</Muted>
            </Card>
          )}
        </>
      )}
    </Page>
  );
}

/** Claims & Insurance (web /org/claims). */
export default function AdminClaimsScreen() {
  const me = useCurrentUser();
  const access = useWebAccess('/org/claims', 'expense');
  if (!access.ok) return <NoAccess title="Claims & Insurance" reason={access.reason} role={me.role} />;
  return <OrgClaims />;
}
