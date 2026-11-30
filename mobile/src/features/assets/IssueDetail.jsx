// Condition issue tracker (web AssetIssueDetail) for the holder ("self") and the manager / Finance ("manager").
// The assessment and repair steps belong to the asset manager's workspace (web /org/assets).
import { useState } from 'react';
import { View } from 'react-native';
import { empName, issueStatusTone, KV, severityTone, Stepper, toast } from '@/features/assets/asset-parts';
import { FileBadges } from '@/features/travel/attachments';
import { Body, Chips, Heading, Small, Strong } from '@/features/travel/shared';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, Select } from '@/ui/kit';
import { can, useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  bookValue,
  canFinanceReviewIssue,
  canManagerReviewIssue,
  financeReviewAssetIssue,
  issueStepIndex,
  issueSteps,
  managerReviewAssetIssue,
  RECOVERY_MODES,
  useAssets,
  useIssuances,
} from '@/web/features/assets/data/asset-data';
import { exportReportPdf } from '@/web/lib/export-utils';
import { inr } from '@/web/lib/store';

const MANAGER_VIEWS = ['Agree — employee at fault', 'Partial responsibility', 'Disagree — treat as asset fault'];
const FINANCE_DECISIONS = ['Recover full cost', 'Recover partially', 'Waive'];
const options = (list) => list.map((x) => ({ value: x, label: x }));

function ManagerForm({ issue, me }) {
  const [decision, setDecision] = useState('Agree — employee at fault');
  const [remarks, setRemarks] = useState('');
  return (
    <View style={{ gap: 12 }}>
      <Select label="Your view" value={decision} onChange={setDecision} options={options(MANAGER_VIEWS)} />
      <Field
        label="Remarks *"
        multiline
        value={remarks}
        onChangeText={setRemarks}
        placeholder="Context — was the asset used as instructed, any prior warnings, mitigating factors"
      />
      <Button
        title="Submit remarks"
        disabled={!remarks.trim()}
        onPress={() => toast(managerReviewAssetIssue(issue.id, me, { decision, remarks: remarks.trim() }).message)}
      />
    </View>
  );
}

function FinanceForm({ issue, asset, me }) {
  const [decision, setDecision] = useState('Recover partially');
  const [recovery, setRecovery] = useState(
    String(issue.estimatedCost ? Math.round(issue.estimatedCost / 2) : 0),
  );
  const [recoveryMode, setRecoveryMode] = useState('Salary deduction');
  const [remarks, setRemarks] = useState('');
  const waive = decision === 'Waive';
  const cap = Math.max(issue.estimatedCost ?? 0, asset?.cost ?? 0);
  const amount = Number(recovery);
  const bad = !waive && (!(amount > 0) || (cap > 0 && amount > cap));
  return (
    <View style={{ gap: 12 }}>
      <Select label="Decision" value={decision} onChange={setDecision} options={options(FINANCE_DECISIONS)} />
      <View style={{ gap: 4 }}>
        <Field
          label="Recovery amount (₹)"
          keyboardType="numeric"
          value={waive ? '0' : recovery}
          editable={!waive}
          onChangeText={setRecovery}
        />
        {bad ? <Small>{amount > cap && cap > 0 ? `Cannot exceed ${inr(cap)}` : 'Enter an amount above zero'}</Small> : null}
      </View>
      {waive ? (
        <KV items={[['Recovery mode', recoveryMode]]} />
      ) : (
        <Select
          label="Recovery mode"
          value={recoveryMode}
          onChange={setRecoveryMode}
          options={options(RECOVERY_MODES.filter((m) => m !== 'Waived'))}
        />
      )}
      <Field
        label="Remarks *"
        multiline
        value={remarks}
        onChangeText={setRemarks}
        placeholder="Basis — book value, insurance, policy clause"
      />
      <Button
        title="Record decision"
        disabled={!remarks.trim() || bad}
        onPress={() => {
          const r = financeReviewAssetIssue(issue.id, me, {
            decision,
            recoveryAmount: Number(recovery) || 0,
            recoveryMode,
            remarks: remarks.trim(),
          });
          toast(r.message);
        }}
      />
    </View>
  );
}

export function IssueDetail({ issue, mode }) {
  const me = useCurrentUser();
  const asset = useAssets().find((a) => a.id === issue.assetId);
  const issuance = useIssuances().find((i) => i.id === issue.issuanceId);
  const active = issueStepIndex(issue) + (issue.status === 'Resolved' || issue.status === 'Closed' ? 1 : 0);
  const isFinance =
    me.role === 'CFO' || me.role === 'Admin' || me.role === 'SuperAdmin' || can(me.role, 'finance.manage');
  // Segregation of duties: the assessor / holder cannot give manager remarks, nor decide recovery.
  const mayManagerReview = canManagerReviewIssue(issue, me);
  const mayFinanceReview = isFinance && canFinanceReviewIssue(issue, me);

  const pdf = () =>
    exportReportPdf({
      title: `Asset condition issue ${issue.id}`,
      subtitle: `${asset?.tag ?? ''} · ${asset?.name ?? issue.assetId} · ${issue.category} · ${issue.status}`,
      columns: ['Item', 'Detail'],
      rows: [
        ['Asset', `${asset?.tag} · ${asset?.name} · ${asset?.serial}`],
        ['Holder', empName(issue.employeeId)],
        ['Raised', `${issue.raisedOn} by ${issue.raisedBy} (${issue.source})`],
        ['Category / severity', `${issue.category} · ${issue.severity}`],
        ['Description', issue.description],
        ['Cause', `${issue.cause}${issue.causeDetails ? ` — ${issue.causeDetails}` : ''}`],
        ['Estimated cost', issue.estimatedCost ? inr(issue.estimatedCost) : '—'],
        ['Manager review', issue.managerDecision ? `${issue.managerDecision} — ${issue.managerRemarks ?? ''}` : '—'],
        [
          'Finance',
          issue.financeDecision
            ? `${issue.financeDecision} · ${inr(issue.recoveryAmount ?? 0)} · ${issue.recoveryMode}`
            : '—',
        ],
        [
          'Resolution',
          issue.resolution
            ? `${issue.resolution}${issue.repairCost ? ` · ${inr(issue.repairCost)}` : ''} — ${issue.resolutionNotes ?? ''}`
            : '—',
        ],
        ...issue.history.map((h) => [`${h.at} · ${h.by}`, `${h.action}${h.note ? ` — ${h.note}` : ''}`]),
      ],
    });

  return (
    <>
      <Card style={{ gap: 8 }}>
        <Heading>
          {issue.id} · {asset?.name ?? issue.assetId}
        </Heading>
        <Small>
          {asset?.tag} · {asset?.serial} · held by {empName(issue.employeeId)} · raised {issue.raisedOn} by{' '}
          {issue.raisedBy} ({issue.source})
        </Small>
        <Chips>
          <Badge label={issue.status} tone={issueStatusTone(issue.status)} />
          <Badge label={issue.category} tone="muted" />
          <Badge label={issue.severity} tone={severityTone(issue.severity)} />
          <Badge
            label={`Cause: ${issue.cause}`}
            tone={
              issue.cause === 'Employee mishandling'
                ? 'danger'
                : issue.cause === 'Asset fault / breakdown'
                  ? 'primary'
                  : 'muted'
            }
          />
        </Chips>
        <Button title="PDF" variant="outline" onPress={pdf} />
      </Card>

      <Card style={{ gap: 10 }}>
        <Heading>Tracking</Heading>
        <Small>
          {issue.cause === 'Employee mishandling'
            ? 'Mishandling path: manager remarks → Finance recovery'
            : issue.cause === 'Asset fault / breakdown'
              ? 'Asset-fault path: repair / replacement'
              : 'Awaiting assessment'}
        </Small>
        <Stepper steps={issueSteps(issue)} active={active} />
      </Card>

      <Card style={{ gap: 10 }}>
        <Body>{issue.description}</Body>
        <FileBadges names={issue.evidence} />
        <KV
          items={[
            ['Noticed on', issue.whenNoticed ?? '—'],
            ['Linked issuance', issuance ? `${issuance.id} · issued ${issuance.issuedOn}` : '—'],
            ['Assessment', issue.assessedBy ? `${issue.assessedOn} · ${issue.assessedBy}` : 'Pending'],
            ['Cause details', issue.causeDetails ?? '—'],
            ['Estimated cost', issue.estimatedCost ? inr(issue.estimatedCost) : '—'],
            ['Book value', asset ? inr(bookValue(asset)) : '—'],
          ]}
        />
      </Card>

      {issue.managerDecision || issue.status === 'Manager review' ? (
        <Card style={{ gap: 10 }}>
          <Heading>Reporting manager&apos;s remarks — {empName(issue.managerId)}</Heading>
          {issue.managerDecision ? (
            <KV
              items={[
                ['Decision', issue.managerDecision],
                ['Remarks', issue.managerRemarks ?? '—'],
                ['On', issue.managerDecidedOn ?? '—'],
              ]}
            />
          ) : (
            <Muted style={{ fontSize: 12 }}>Awaiting the manager&apos;s remarks on whether the employee was at fault.</Muted>
          )}
          {issue.status === 'Manager review' && mayManagerReview && mode !== 'self' ? (
            <ManagerForm key={issue.id} issue={issue} me={me} />
          ) : null}
        </Card>
      ) : null}

      {issue.financeDecision || issue.status === 'Finance review' ? (
        <Card style={{ gap: 10 }}>
          <Heading>Finance — recovery decision</Heading>
          {issue.financeDecision ? (
            <KV
              items={[
                ['Decision', issue.financeDecision],
                ['Recovery', `${inr(issue.recoveryAmount ?? 0)} · ${issue.recoveryMode}`],
                ['Remarks', issue.financeRemarks ?? '—'],
                ['By', `${issue.financeDecidedBy} · ${issue.financeDecidedOn}`],
              ]}
            />
          ) : (
            <Muted style={{ fontSize: 12 }}>
              Manager confirmed rough handling — Finance decides how much (if anything) to recover and how.
            </Muted>
          )}
          {issue.status === 'Finance review' && mayFinanceReview && mode !== 'self' ? (
            <FinanceForm key={issue.id} issue={issue} asset={asset} me={me} />
          ) : null}
        </Card>
      ) : null}

      {issue.resolution ? (
        <Card style={{ gap: 10 }}>
          <Heading>Resolved — {issue.resolution}</Heading>
          <KV
            items={[
              ['Vendor', issue.repairVendor ?? '—'],
              ['Actual cost', issue.repairCost ? inr(issue.repairCost) : '—'],
              ['Notes', issue.resolutionNotes ?? '—'],
              ['By', `${issue.resolvedBy} · ${issue.resolvedOn}`],
            ]}
          />
        </Card>
      ) : null}

      <Card style={{ gap: 10 }}>
        <Heading>History</Heading>
        {issue.history.map((h, i) => (
          <View key={i} style={{ gap: 2 }}>
            <Small>
              {h.at} · {h.by}
            </Small>
            <Strong style={{ fontWeight: '500' }}>
              {h.action}
              {h.note ? ` — ${h.note}` : ''}
            </Strong>
          </View>
        ))}
      </Card>
    </>
  );
}
