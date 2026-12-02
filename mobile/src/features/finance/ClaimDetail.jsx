import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { claimPayable, REIMBURSEMENT_STAGES } from '@/web/features/finance/data/claims-data';
import { inr } from '@/web/lib/store';
import { AttachmentChips } from './Attachments';
import { claimTone, stageTone } from './claims';
import { Buttons, Figures, KV, Panel, Strong, Wrap } from './parts';

export function ClaimStepper({ claim }) {
  const c = useColors();
  const rejected = claim.status === 'Rejected';
  const settled = claim.currentStage === 'Settled';
  const currentIdx = settled ? REIMBURSEMENT_STAGES.length : REIMBURSEMENT_STAGES.indexOf(claim.currentStage);
  return (
    <Wrap>
      {REIMBURSEMENT_STAGES.map((stage, idx) => {
        const done = idx < currentIdx || settled;
        const cur = idx === currentIdx;
        const fill = rejected && cur ? c.danger : done ? c.primary : null;
        const edge = fill ?? (cur ? c.gold : c.border);
        const text = fill ? c.primaryText : cur ? c.goldText : c.muted;
        return (
          <View
            key={stage}
            accessibilityLabel={`${stage}: ${rejected && cur ? 'rejected' : done ? 'done' : cur ? 'current' : 'pending'}`}
            style={{
              borderWidth: 1,
              borderRadius: 999,
              paddingHorizontal: 8,
              paddingVertical: 2,
              borderColor: edge,
              backgroundColor: fill ?? (cur ? c.goldSoft : c.mutedBg),
            }}>
            <Text style={{ color: text, fontSize: 11, fontWeight: '600' }}>
              {idx + 1} {stage}
            </Text>
          </View>
        );
      })}
    </Wrap>
  );
}

/**
 * What the employee submitted plus the approval pipeline (web ClaimDetailDialog). Approve / reject show only when
 * `canAction` is set; each button also needs its own grant (`canApprove` / `canReject`) and handler.
 */
export function ClaimDetail({ claim, canAction, canApprove = true, canReject = true, onApprove, onReject }) {
  const c = useColors();
  const [remarks, setRemarks] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const items = claim.items ?? [];
  const itemsTotal = items.reduce((s, i) => s + i.amount, 0);
  const overLimit = claim.policyLimit ? claim.amount > claim.policyLimit : false;
  const attachments = claim.attachments ?? (claim.document ? [claim.document] : []);
  const actionable = canAction && claim.currentStage !== 'Settled' && claim.status !== 'Rejected';
  const isAccounts = claim.currentStage === 'Accounts';
  const showApprove = canApprove && !!onApprove;
  const showReject = canReject && !!onReject;

  return (
    <>
      <Card style={{ gap: 6 }}>
        <Strong style={{ fontSize: 17 }}>{claim.name}</Strong>
        <Muted style={{ fontSize: 12 }}>
          {claim.id} · {claim.employee} ({claim.empId}){claim.department ? ` · ${claim.department}` : ''}
          {claim.designation ? ` · ${claim.designation}` : ''}
          {claim.branch ? ` · ${claim.branch}` : ''}
        </Muted>
      </Card>

      <Figures
        items={[
          ['Claimed', inr(claim.amount)],
          ['Advance adjusted', claim.advanceAdjusted ? `− ${inr(claim.advanceAdjusted)}` : '—'],
          ['Net payable', inr(claimPayable(claim))],
          [
            'Policy limit',
            claim.policyLimit ? inr(claim.policyLimit) : '—',
            overLimit ? `exceeds limit by ${inr(claim.amount - (claim.policyLimit ?? 0))}` : null,
            overLimit ? 'danger' : null,
          ],
        ]}
      />

      <Wrap>
        <Badge label={claim.status} tone={claimTone(claim.status)} />
        <Badge label={`Stage: ${claim.currentStage}`} tone={stageTone(claim.currentStage, claim.status)} />
        <Badge label={claim.category} tone="primary" />
        <Badge label={claim.type} tone="muted" />
      </Wrap>
      <ClaimStepper claim={claim} />

      <Panel title="Submitted by the employee">
        <KV
          items={[
            ['Purpose', claim.purpose ?? claim.description],
            ['Description', claim.description],
            ['Expense date', claim.date],
            ['Expense period', claim.periodFrom ? `${claim.periodFrom} → ${claim.periodTo ?? claim.periodFrom}` : '—'],
            ['Project / client', [claim.project, claim.client].filter(Boolean).join(' · ') || '—'],
            ['Cost centre', claim.costCentre ?? '—'],
            ['Payment preference', claim.paymentMode ?? 'With salary (payroll)'],
            ['Pay to', claim.bankAccount ?? 'Salary account on record'],
            ['Advance reference', claim.advanceRef ?? '—'],
            ['Submitted on', claim.submittedOn ?? claim.trail[0]?.at ?? claim.date],
            ['Declaration', claim.declaration ? 'Employee declared bills are genuine, not claimed elsewhere' : '—'],
          ]}
        />
      </Panel>

      <Panel title={`Bills (${items.length})`} subtitle={`Total ${inr(itemsTotal || claim.amount)}`}>
        {items.map((i, k) => (
          <View key={k} style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 10, gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Strong style={{ flexShrink: 1 }}>{i.vendor}</Strong>
              <Strong>{inr(i.amount)}</Strong>
            </View>
            <Row label="Date" value={i.date} />
            <Row label="Bill no." value={i.billNo || '—'} />
            <Row label="Description" value={i.description} />
            <Row label="Paid via" value={i.paidVia} />
            {i.attachment ? (
              <AttachmentChips names={[i.attachment]} context={`Bill ${i.billNo || ''} · ${i.vendor || ''}`} />
            ) : (
              <Text style={{ color: c.danger, fontSize: 12 }}>Attachment missing</Text>
            )}
          </View>
        ))}
        {items.length ? null : <Muted>No itemised bills — single document {claim.document || 'not attached'}.</Muted>}
      </Panel>

      <Panel title="Attachments">
        <AttachmentChips names={attachments} context={`Claim ${claim.id}`} />
        {attachments.length ? null : <Muted>None attached.</Muted>}
      </Panel>

      <Panel title="Approval trail">
        {claim.trail.map((t, i) => (
          <View key={i} style={{ gap: 2 }}>
            <Strong>
              {t.stage} — {t.action}
            </Strong>
            <Muted style={{ fontSize: 12 }}>
              {t.at} · by {t.actor}
            </Muted>
            {t.remarks ? <Muted style={{ fontSize: 12 }}>“{t.remarks}”</Muted> : null}
          </View>
        ))}
      </Panel>

      {actionable && (showApprove || showReject) ? (
        <Panel title={`Your action · ${claim.currentStage} stage`} style={{ borderColor: c.primary }}>
          <Field
            label="Remarks"
            value={remarks}
            onChangeText={setRemarks}
            multiline
            placeholder={
              rejecting
                ? 'Reason for rejection (the employee sees this)…'
                : 'Remarks (optional) — e.g. verified against bills / within policy…'
            }
          />
          {rejecting ? (
            <Buttons>
              <Button title="Back" variant="outline" onPress={() => setRejecting(false)} />
              {showReject ? (
                <Button
                  title="Confirm rejection"
                  variant="danger"
                  disabled={!remarks.trim()}
                  onPress={() => onReject(remarks.trim())}
                />
              ) : null}
            </Buttons>
          ) : (
            <Buttons>
              {showReject ? <Button title="Reject" variant="outline" onPress={() => setRejecting(true)} /> : null}
              {showApprove ? (
                <Button title={isAccounts ? 'Process payment' : 'Approve'} onPress={() => onApprove(remarks.trim())} />
              ) : null}
            </Buttons>
          )}
        </Panel>
      ) : null}
    </>
  );
}
