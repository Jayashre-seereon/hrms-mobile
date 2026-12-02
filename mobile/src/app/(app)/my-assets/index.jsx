import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ReportIssueSheet, RequestAssetSheet, ReturnAssetSheet } from '@/features/assets/AssetForms';
import {
  empName,
  issueHref,
  issueStatusTone,
  requestTone,
  severityTone,
  Stepper,
} from '@/features/assets/asset-parts';
import { MyAssetCard } from '@/features/assets/MyAssetCard';
import { Body, Box, Chips, Gate, Heading, Small, Strong } from '@/features/travel/shared';
import { Button, Card, Muted } from '@/ui/components';
import { Badge, Header, Page } from '@/ui/kit';
import {
  canFinanceReviewIssue,
  canManagerReviewIssue,
  issueStepIndex,
  issueSteps,
  useAssetIssues,
  useAssets,
  useIssuances,
  useMyAssetIssues,
  useMyAssetRequests,
  useMyAssets,
} from '@/web/features/assets/data/asset-data';
import { can, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { exportReportPdf } from '@/web/lib/export-utils';

function MyAssets() {
  const router = useRouter();
  const me = useCurrentUser();
  const assets = useMyAssets(me.id);
  const requests = useMyAssetRequests(me.id);
  const issues = useMyAssetIssues(me.id);
  const issuances = useIssuances();
  const allAssets = useAssets();
  const allIssues = useAssetIssues();
  // Reporting managers (remarks on a mishandling finding) and Finance (recovery decision) act from here.
  const isFinance = me.role === 'CFO' || can(me.role, 'finance.manage');
  // Same rules as the data layer: own company only, and never the employee / assessor / reviewing manager.
  const toAct = allIssues.filter(
    (i) =>
      (i.status === 'Manager review' && canManagerReviewIssue(i, me)) ||
      (i.status === 'Finance review' && isFinance && canFinanceReviewIssue(i, me)),
  );
  const [reportFor, setReportFor] = useState(null);
  const [returnFor, setReturnFor] = useState(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const activeOf = (a) => issuances.find((i) => i.assetId === a.id && i.status === 'Active');
  const openIssues = issues.filter((i) => i.status !== 'Closed');
  const nameOfAsset = (id) => allAssets.find((a) => a.id === id)?.name ?? id;

  return (
    <Page>
      <Header title="My Assets" />
      <Muted>
        Equipment and licenses issued to you — acknowledge receipt, return an asset, report a problem, and raise new
        requests.
      </Muted>
      <Button title="Request Asset" onPress={() => setRequestOpen(true)} />
      <Button
        title="Download"
        variant="outline"
        onPress={() =>
          exportReportPdf({
            title: 'My Assets',
            subtitle: `${me.name} · ${me.designation}`,
            columns: ['Tag', 'Asset', 'Type', 'Serial / Key', 'Issued on', 'Expected return', 'Condition'],
            rows: assets.map((a) => {
              const i = activeOf(a);
              return [
                a.tag,
                a.name,
                a.type,
                a.licenseKey ?? a.serial,
                i?.issuedOn ?? a.issuedOn ?? '—',
                i?.expectedReturn ?? 'Until separation',
                a.condition,
              ];
            }),
          })
        }
      />

      {assets.map((a) => (
        <MyAssetCard
          key={a.id}
          asset={a}
          issuance={activeOf(a)}
          issue={issues.find((x) => x.assetId === a.id && x.status !== 'Closed' && x.status !== 'Resolved')}
          onOpen={() => router.push(`/my-assets/${encodeURIComponent(a.id)}`)}
          onReturn={() => setReturnFor(a)}
          onReport={() => setReportFor(a)}
          onOpenIssue={(id) => router.push(issueHref(id))}
        />
      ))}
      {assets.length === 0 ? (
        <Card>
          <Muted>No assets issued to you yet. Raise a request and it routes to your HOD and HR.</Muted>
        </Card>
      ) : null}

      {toAct.length > 0 ? (
        <Card style={{ gap: 10 }}>
          <Heading>Asset issues awaiting your action</Heading>
          <Small>
            {isFinance ? 'Recovery decisions for confirmed mishandling, and ' : ''}remarks requested from you as the
            reporting manager.
          </Small>
          {toAct.map((i) => (
            <Box key={i.id}>
              <Strong>
                {i.id} · {nameOfAsset(i.assetId)}
              </Strong>
              <Small>
                held by {empName(i.employeeId)} · {i.category}
              </Small>
              <Chips>
                <Badge label={i.status} tone={issueStatusTone(i.status)} />
              </Chips>
              <Button
                title={i.status === 'Finance review' ? 'Record decision' : 'Give remarks'}
                onPress={() => router.push(issueHref(i.id, 'manager'))}
              />
            </Box>
          ))}
        </Card>
      ) : null}

      {openIssues.length > 0 ? (
        <Card style={{ gap: 10 }}>
          <Heading>My asset issues</Heading>
          <Small>
            Damage / breakdown reports and what happens next. Mishandling findings go to your manager for remarks and
            then to Finance; asset faults go straight to repair.
          </Small>
          {openIssues.map((i) => (
            <Box key={i.id} onPress={() => router.push(issueHref(i.id))}>
              <Strong>
                {i.id} · {nameOfAsset(i.assetId)}
              </Strong>
              <Chips>
                <Badge label={i.category} tone="muted" />
                <Badge label={i.severity} tone={severityTone(i.severity)} />
                <Badge label={i.status} tone={issueStatusTone(i.status)} />
              </Chips>
              <Small>
                {i.raisedOn} · {i.source}
              </Small>
              <Stepper
                steps={issueSteps(i)}
                active={issueStepIndex(i) + (i.status === 'Resolved' || i.status === 'Closed' ? 1 : 0)}
              />
              {i.financeDecision ? (
                <Small>
                  {i.financeDecision === 'Waive'
                    ? 'Recovery waived.'
                    : `Finance: ${i.financeDecision} — ₹ ${(i.recoveryAmount ?? 0).toLocaleString('en-IN')} via ${i.recoveryMode}.`}
                </Small>
              ) : null}
            </Box>
          ))}
        </Card>
      ) : null}

      <Card style={{ gap: 10 }}>
        <Heading>My asset requests</Heading>
        {requests.length === 0 ? <Muted>You haven&apos;t raised any asset requests.</Muted> : null}
        {requests.map((r) => (
          <Box key={r.id}>
            <Strong>{r.assetType}</Strong>
            <Chips>
              <Badge label={r.status} tone={requestTone(r.status)} />
              <Badge label={r.urgency} tone="muted" />
              {r.neededBy ? <Badge label={`Needed by ${r.neededBy}`} tone="muted" /> : null}
            </Chips>
            <Small>
              {r.id} · {r.raisedOn}
            </Small>
            <Body>{r.reason}</Body>
            {r.purpose || r.specifications ? (
              <Small>
                {r.purpose}
                {r.project ? ` · ${r.project}` : ''}
                {r.specifications ? ` · ${r.specifications}` : ''}
              </Small>
            ) : null}
            <Chips>
              {r.chain.map((s, i) => (
                <Badge key={i} label={`${s.label}: ${s.approverName} · ${s.status}`} tone={requestTone(s.status)} />
              ))}
            </Chips>
          </Box>
        ))}
      </Card>

      {requestOpen ? <RequestAssetSheet onClose={() => setRequestOpen(false)} /> : null}
      {returnFor ? (
        <ReturnAssetSheet asset={returnFor} issuance={activeOf(returnFor)} onClose={() => setReturnFor(null)} />
      ) : null}
      {reportFor ? (
        <ReportIssueSheet
          asset={reportFor}
          employeeId={me.id}
          onClose={() => setReportFor(null)}
          onRaised={(id) => {
            setReportFor(null);
            router.push(issueHref(id));
          }}
        />
      ) : null}
    </Page>
  );
}

/** My Assets (web /emp/assets). */
export default function MyAssetsScreen() {
  return (
    <Gate webPath="/emp/assets" module="assets" title="My Assets">
      <MyAssets />
    </Gate>
  );
}
