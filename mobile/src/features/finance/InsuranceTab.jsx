import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { Badge, ItemCard } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { INSURANCE } from '@/features/employees/screens';
import { useScreenAccess } from '@/lib/access';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { actInsuranceClaim, insuranceStore, useInsuranceClaims } from '@/web/features/finance/data/claims-data';
import { exportReportPdf } from '@/web/lib/export-utils';
import { inr } from '@/web/lib/store';
import { useScopedIds } from './access';
import { AttachmentChips } from './Attachments';
import { Buttons, Panel, Strong, Wrap } from './parts';

function exportPolicies(rows) {
  exportReportPdf({
    title: 'Employee Insurance Register',
    subtitle: `${rows.length} policies`,
    summary: [
      { label: 'Policies', value: String(rows.length) },
      { label: 'Total cover', value: inr(rows.reduce((s, r) => s + r.amount, 0)) },
      { label: 'Monthly deduction', value: inr(rows.reduce((s, r) => s + r.deduction, 0)) },
    ],
    columns: [
      'Policy',
      'Employee',
      'Insurer',
      'Policy no.',
      'Type',
      'Category',
      'Cover',
      'Validity',
      'Deduction',
      'Status',
    ],
    rows: rows.map((r) => [
      r.id,
      `${r.employee} (${r.empId})`,
      r.insurer,
      r.policyNumber,
      r.type,
      r.category,
      inr(r.amount),
      `${r.validFrom} → ${r.validTo}`,
      inr(r.deduction),
      r.status,
    ]),
  });
}

/** Employee insurance register + insurance claims (web employees/components/InsuranceTab.jsx). */
export function InsuranceTab() {
  const router = useRouter();
  // Web: Export PDF needs Export, Assign Insurance needs Create on the Insurance screen.
  const access = useScreenAccess(INSURANCE);
  const canExport = access.can('Export');
  const canCreate = access.can('Create');
  const scopedIds = useScopedIds();
  const rows = insuranceStore.use().filter((r) => scopedIds.has(r.empId));
  return (
    <>
      <Panel
        title="Employee Insurance"
        subtitle="Employee, insurer and cover details — the monthly premium flows into payroll deductions">
        {canExport || canCreate ? (
          <Buttons>
            {canExport ? <Button title="Export PDF" variant="outline" onPress={() => exportPolicies(rows)} /> : null}
            {canCreate ? (
              <Button title="Assign Insurance" onPress={() => router.push('/admin/claims/assign-insurance')} />
            ) : null}
          </Buttons>
        ) : null}
      </Panel>
      {rows.map((r) => (
        <ItemCard
          key={r.id}
          title={r.employee}
          badge={<Badge label={r.status} tone="primary" />}
          lines={[
            `${r.id} · ${r.empId} · ${r.department}`,
            `${r.insurer} · ${r.policyNumber}`,
            `${r.type} · ${r.category}`,
            `Cover ${inr(r.amount)} · Payroll deduction ${inr(r.deduction)}`,
            `Validity ${r.validFrom} → ${r.validTo}`,
          ]}
          onPress={() => router.push(`/admin/claims/insurance/${encodeURIComponent(r.id)}`)}
        />
      ))}
      {rows.length ? null : (
        <Card>
          <Muted>No insurance assigned yet.</Muted>
        </Card>
      )}
      <InsuranceClaims scopedIds={scopedIds} />
    </>
  );
}

const tone = (s) => (s === 'Settled' || s === 'Approved' ? 'primary' : s === 'Rejected' ? 'danger' : 'warning');

/* The web asks with window.prompt; each action here opens a one-field sheet. */
const PROMPTS = {
  approve: {
    title: 'Approve',
    label: (c) => `Admissible amount for ${c.id} (claimed ${inr(c.claimAmount)}):`,
    preset: (c) => String(c.claimAmount),
  },
  reject: { title: 'Reject', label: (c) => `Reason for rejecting ${c.id}:`, preset: () => '' },
  settle: { title: 'Settle', label: (c) => `Payment reference (UTR) for ${c.id}:`, preset: () => '' },
};

/** Insurance claims — review, approve (admissible amount), reject and settle, with the trail on each claim. */
function InsuranceClaims({ scopedIds }) {
  const me = useCurrentUser();
  const claims = useInsuranceClaims().filter((c) => scopedIds.has(c.empId));
  const access = useScreenAccess(INSURANCE);
  // Taking a claim up for review edits it; approve / reject / settle are decisions → Approve.
  const canReview = access.can('Edit');
  const canDecide = access.can('Approve');
  const canAct = canReview || canDecide;
  const [prompt, setPrompt] = useState(null); // { action, claim }
  const [text, setText] = useState('');
  const act = (r) => Alert.alert('Insurance claim', r.message);
  const ask = (action, claim) => {
    setText(PROMPTS[action].preset(claim));
    setPrompt({ action, claim });
  };
  const submit = () => {
    const { action, claim } = prompt;
    // Like the web, an empty rejection reason does nothing.
    if (action === 'reject' && !text.trim()) return;
    const key = { approve: 'amount', reject: 'note', settle: 'ref' }[action];
    setPrompt(null);
    act(actInsuranceClaim(claim.id, me.name, action, { [key]: text, byId: me.id }));
  };

  return (
    <>
      <Panel
        title="Insurance claims"
        subtitle="Hospitalisation and reimbursement claims against the policies above — review, approve the admissible amount, reject with a reason, and settle with the payment reference."
      />
      {claims.length === 0 ? (
        <Card>
          <Muted>No insurance claims raised.</Muted>
        </Card>
      ) : null}
      {claims.map((c) => {
        const last = c.trail[c.trail.length - 1];
        const mayAct = canAct && c.empId !== me.id;
        return (
          <Card key={c.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
              <Strong style={{ flexShrink: 1 }}>{c.employee}</Strong>
              <Badge label={c.status} tone={tone(c.status)} />
            </View>
            <Muted style={{ fontSize: 12 }}>
              {c.id} · {c.raisedOn}
            </Muted>
            <Muted>{c.details}</Muted>
            <Row label="Policy" value={`${c.type} · ${c.policyNumber}`} />
            <Row label="Nature" value={c.nature} />
            <Row label="Claimed" value={inr(c.claimAmount)} />
            <Row label="Approved" value={c.approvedAmount ? inr(c.approvedAmount) : '—'} />
            <Wrap>
              <AttachmentChips names={c.documents} context={`Insurance claim ${c.id}`} />
            </Wrap>
            <Muted style={{ fontSize: 12 }}>
              {last?.action} · {last?.by}
            </Muted>
            {!mayAct ? (
              canAct ? (
                <Muted style={{ fontSize: 12 }}>Your own claim</Muted>
              ) : null
            ) : (
              <Buttons>
                {canReview && c.status === 'Pending' ? (
                  <Button
                    key="review"
                    title="Take up for review"
                    variant="outline"
                    onPress={() => act(actInsuranceClaim(c.id, me.name, 'review', { byId: me.id }))}
                  />
                ) : null}
                {canDecide && (c.status === 'Pending' || c.status === 'Under Review') ? (
                  <Button key="approve" title="Approve" onPress={() => ask('approve', c)} />
                ) : null}
                {canDecide && (c.status === 'Pending' || c.status === 'Under Review') ? (
                  <Button key="reject" title="Reject" variant="outline" onPress={() => ask('reject', c)} />
                ) : null}
                {canDecide && c.status === 'Approved' ? (
                  <Button key="settle" title="Settle" onPress={() => ask('settle', c)} />
                ) : null}
              </Buttons>
            )}
          </Card>
        );
      })}
      <Sheet
        visible={!!prompt}
        title={prompt ? `${PROMPTS[prompt.action].title} ${prompt.claim.id}` : ''}
        action="OK"
        onAction={submit}
        onClose={() => setPrompt(null)}>
        {prompt ? (
          <Field
            label={PROMPTS[prompt.action].label(prompt.claim)}
            value={text}
            onChangeText={setText}
            keyboardType={prompt.action === 'approve' ? 'numeric' : 'default'}
            autoFocus
          />
        ) : null}
      </Sheet>
    </>
  );
}
