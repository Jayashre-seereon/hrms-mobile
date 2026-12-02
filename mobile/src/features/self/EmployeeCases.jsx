/**
 * Web EmployeeCases in "self" mode: promotions, transfers, warnings (with acknowledgement), resignation & exit,
 * referrals, insurance and retirement from the web's on-device records, with the same letters.
 */
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Box, Tags, ToneBadge } from '@/features/performance/parts';
import { Button, Field, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  acknowledgeWarning,
  caseTone,
  renderPromotionLetter,
  renderTerminationLetter,
  renderTransferLetter,
  renderWarningLetter,
  useCasesForEmployee,
} from '@/web/features/employees/data/people-cases';
import { fmtDate, myExitHistory, stageTone, useExitRequests } from '@/web/features/exit/data/exit-data';
import { useRetirements } from '@/web/features/exit/data/hr-policy';
import { insuranceStore } from '@/web/features/finance/data/claims-data';
import { Section } from './parts';

const inr = (n) => Math.round(Number(n) || 0).toLocaleString('en-IN');

function Group({ title, count, children }) {
  return (
    <Section title={title} right={<Badge label={String(count)} tone="muted" />}>
      {count === 0 ? <Muted>No records.</Muted> : children}
    </Section>
  );
}

function Line({ children, small, bold }) {
  const c = useColors();
  return (
    <Text
      style={{
        color: small ? c.muted : c.text,
        fontSize: small ? 12 : 13.5,
        fontWeight: bold ? '700' : '400',
      }}>
      {children}
    </Text>
  );
}

function Head({ id, right, children }) {
  return (
    <>
      <Tags>
        <Line small>{id}</Line>
        {children}
      </Tags>
      {right ? <Line small>{right}</Line> : null}
    </>
  );
}

const status = (s) => <ToneBadge label={s} cls={caseTone(s)} />;

function Letter({ title, render }) {
  const open = () => {
    try {
      if (!render()) Alert.alert('Letter', 'No letter template is available for this record.');
    } catch (e) {
      Alert.alert('Letter', e?.message || 'Could not create the letter.');
    }
  };
  return <Button title={title} variant="outline" onPress={open} />;
}

export function EmployeeCases({ empId }) {
  const c = useColors();
  const me = useCurrentUser();
  const { promotions, transfers, terminations, warnings, referrals } = useCasesForEmployee(empId);
  const insurance = insuranceStore.use().filter((i) => i.empId === empId);
  const retirements = useRetirements().filter((r) => r.empId === empId);
  const resignations = myExitHistory(useExitRequests(), empId);
  const [ack, setAck] = useState({});
  return (
    <>
      <Group title="Promotions & appraisal outcomes" count={promotions.length}>
        {promotions.map((p) => (
          <Box key={p.id}>
            <Head id={p.id} right={`Effective ${p.effectiveFrom}`}>
              {status(p.status)}
            </Head>
            <Line>
              {p.fromDesignation} → {p.toDesignation} · grade {p.fromGrade} → {p.toGrade} · CTC ₹{inr(p.fromCtc)} → ₹
              {inr(p.toCtc)} ({p.hikePct} %)
            </Line>
            <Line small>
              {p.purpose}
              {p.appraisalRef ? ` · ${p.appraisalRef}` : ''} · {p.basis}
            </Line>
            {p.status === 'Effective' && p.letterMode !== 'Attach signed letter' ? (
              <Letter title={`${p.letterType} ${p.letterRef ?? ''}`} render={() => renderPromotionLetter(p)} />
            ) : null}
            {p.status === 'Effective' && p.letterMode === 'Attach signed letter' ? (
              <Badge label={p.letterFile} tone="muted" />
            ) : null}
          </Box>
        ))}
      </Group>

      <Group title="Transfers" count={transfers.length}>
        {transfers.map((t) => (
          <Box key={t.id}>
            <Head id={t.id} right={`Effective ${t.effectiveFrom}`}>
              <Badge label={t.type} tone="muted" />
              {status(t.status)}
            </Head>
            <Line>
              {t.fromDept}, {t.fromBranch} → {t.toDept}, {t.toBranch}
              {t.toManager ? ` · reports to ${t.toManager}` : ''}
              {t.newDesignation ? ` · ${t.newDesignation}` : ''}
            </Line>
            <Line small>
              {t.reason}
              {t.relocationAllowance ? ` · relocation ₹${inr(t.relocationAllowance)}` : ''}
              {t.handoverTo ? ` · handover to ${t.handoverTo}` : ''}
            </Line>
            {t.letterRef ? (
              <Letter title={`Transfer letter ${t.letterRef}`} render={() => renderTransferLetter(t)} />
            ) : null}
          </Box>
        ))}
      </Group>

      <Group title="Warnings" count={warnings.length}>
        {warnings.map((w) => (
          <Box key={w.id}>
            <Head id={w.id} right={`Issued ${w.issuedOn} by ${w.issuedBy}`}>
              <Badge label={w.severity} tone={w.severity === 'Level 3 (final)' ? 'danger' : 'muted'} />
              {status(w.status)}
            </Head>
            <Line>
              {w.type} · {w.category} · incident {w.incidentDate}
            </Line>
            <Line small>{w.description}</Line>
            {w.improvementPlan ? (
              <Line>
                Improvement plan: {w.improvementPlan} · review {w.reviewDate}
              </Line>
            ) : null}
            {w.letterRef ? <Letter title={`Letter ${w.letterRef}`} render={() => renderWarningLetter(w)} /> : null}
            {w.acknowledged ? (
              <Text style={{ color: c.primary, fontSize: 12 }}>
                ✓ Acknowledged {w.acknowledgedOn}
                {w.employeeComment ? ` — "${w.employeeComment}"` : ''}
              </Text>
            ) : null}
            {!w.acknowledged && w.status === 'Effective' ? (
              <Box tone="gold">
                <Field
                  label="Your comment (optional)"
                  value={ack[w.id] ?? ''}
                  onChangeText={(v) => setAck((s) => ({ ...s, [w.id]: v }))}
                  multiline
                />
                <Button
                  title="Acknowledge receipt"
                  onPress={() => {
                    acknowledgeWarning(w.id, ack[w.id] ?? '', me);
                    Alert.alert('Warning', 'Acknowledgement recorded and shared with HR.');
                  }}
                />
              </Box>
            ) : null}
          </Box>
        ))}
      </Group>

      <Group title="Resignation & exit" count={resignations.length + terminations.length}>
        {resignations.map((r) => (
          <Box key={r.id}>
            <Head id={r.id} right={`Applied ${fmtDate(r.appliedOn)}`}>
              <ToneBadge label={r.stage} cls={stageTone(r.stage)} />
            </Head>
            <Line>
              Resignation · requested last working day {fmtDate(r.requestedLwd)}
              {r.noticeEnd ? ` · notice ends ${fmtDate(r.noticeEnd)}` : ''}
            </Line>
            <Line small>{r.reason}</Line>
          </Box>
        ))}
        {terminations.map((t) => (
          <Box key={t.id} tone="danger">
            <Head id={t.id} right={`LWD ${t.lastWorkingDay}`}>
              <Badge label={t.type} tone="danger" />
              {status(t.status)}
            </Head>
            {t.status === 'Effective' ? (
              <Line small>Termination letter issued · complete exit formalities and asset return on this portal.</Line>
            ) : null}
            {t.letterRef ? <Letter title={`Letter ${t.letterRef}`} render={() => renderTerminationLetter(t)} /> : null}
          </Box>
        ))}
      </Group>

      <Group title="Referrals made" count={referrals.length}>
        {referrals.map((r) => (
          <Box key={r.id}>
            <Head id={r.id} right={r.createdOn}>
              {status(r.status)}
            </Head>
            <Line>
              {r.candidate} · {r.jobTitle}
              {r.bonusEligible
                ? ` · bonus ₹${inr(r.bonusAmount)}${r.bonusPaidOn ? ` paid ${r.bonusPaidOn}` : ''}`
                : ''}
            </Line>
          </Box>
        ))}
      </Group>

      <Group title="Insurance & retirement" count={insurance.length + retirements.length}>
        {insurance.map((i) => (
          <Box key={i.id}>
            <Head id={i.id} right={`${i.validFrom} → ${i.validTo}`}>
              <Badge label={i.type} tone="muted" />
            </Head>
            <Line>
              {i.insurer} · policy {i.policyNumber} · sum insured ₹{inr(i.amount)}
            </Line>
            <Line small>
              Nominee {i.nominee} ({i.nomineeRelation}) · premium ₹{inr(i.premium)}
              {i.deduction ? ` · employee share ₹${inr(i.deduction)}/month` : ''}
            </Line>
          </Box>
        ))}
        {retirements.map((r) => (
          <Box key={r.empId + r.retiredOn}>
            <Tags>
              <Badge label={r.reason} tone="muted" />
              <Line small>Retired {r.retiredOn}</Line>
            </Tags>
            <Line>
              {r.reEngaged
                ? `Re-engaged on contract for ${r.contractMonths} months from ${r.contractFrom} at ₹${inr(r.contractCtc ?? 0)}`
                : 'Superannuation processed'}{' '}
              · {r.note}
            </Line>
          </Box>
        ))}
      </Group>
    </>
  );
}
