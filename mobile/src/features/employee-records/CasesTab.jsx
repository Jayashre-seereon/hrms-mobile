/**
 * Web EmployeeCases (HR view), the "Cases & Letters" tab: promotions, transfers, warnings, resignation and
 * termination, referrals, insurance and retirement of one employee, with their letters.
 */
import { Alert, Text, View } from 'react-native';
import { Button, Card, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  renderPromotionLetter,
  renderTerminationLetter,
  renderTransferLetter,
  renderWarningLetter,
  useCasesForEmployee,
} from '@/web/features/employees/data/people-cases';
import { fmtDate, myExitHistory, useExitRequests } from '@/web/features/exit/data/exit-data';
import { useRetirements } from '@/web/features/exit/data/hr-policy';
import { insuranceStore } from '@/web/features/finance/data/claims-data';
import { caseBadgeTone, rupees as inr } from './parts';

/** The web's stage colours: gold in review, blue in clearance, green in notice, muted once over. */
const stageBadge = (stage) =>
  ['Manager Review', 'HR Review'].includes(stage)
    ? 'warning'
    : ['HR Clearance', 'Final Settlement', 'Notice Period', 'Retained'].includes(stage)
      ? 'primary'
      : ['Exit Completed', 'Withdrawn'].includes(stage)
        ? 'muted'
        : 'danger';

function Group({ title, count, children }) {
  const c = useColors();
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: c.text, fontWeight: '800', flexShrink: 1 }}>{title}</Text>
        <Badge label={String(count)} tone="muted" />
      </View>
      {count === 0 ? <Muted>No records.</Muted> : children}
    </Card>
  );
}

/** One record inside a group. */
function Item({ id, badges, when, children, danger }) {
  const c = useColors();
  return (
    <View style={{ borderWidth: 1, borderRadius: 12, padding: 10, gap: 6, borderColor: danger ? c.danger : c.border }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        {id ? <Text style={{ color: c.text, fontSize: 12, fontWeight: '700' }}>{id}</Text> : null}
        {badges}
      </View>
      {when ? <Muted style={{ fontSize: 12 }}>{when}</Muted> : null}
      {children}
    </View>
  );
}

function Line({ children }) {
  const c = useColors();
  return <Text style={{ color: c.text, fontSize: 14 }}>{children}</Text>;
}
const Small = ({ children }) => <Muted style={{ fontSize: 12 }}>{children}</Muted>;

function Letter({ title, onPress }) {
  return <Button title={title} variant="outline" onPress={onPress} />;
}

export default function CasesTab({ empId }) {
  const { promotions, transfers, terminations, warnings, referrals } = useCasesForEmployee(empId);
  const insurance = insuranceStore.use().filter((i) => i.empId === empId);
  const retirements = useRetirements().filter((r) => r.empId === empId);
  const resignations = myExitHistory(useExitRequests(), empId);
  // The web renderers return false when no letter template is set up.
  const letter = (render, row) => {
    if (render(row) === false) Alert.alert('Letter', 'No letter template is set up for this company.');
  };

  return (
    <>
      <Group title="Promotions & appraisal outcomes" count={promotions.length}>
        {promotions.map((c) => (
          <Item
            key={c.id}
            id={c.id}
            badges={<Badge label={c.status} tone={caseBadgeTone(c.status)} />}
            when={`Effective ${c.effectiveFrom}`}>
            <Line>
              {c.fromDesignation} → {c.toDesignation} · grade {c.fromGrade} → {c.toGrade} · CTC ₹{inr(c.fromCtc)} → ₹
              {inr(c.toCtc)} ({c.hikePct} %)
            </Line>
            <Small>
              {c.purpose}
              {c.appraisalRef ? ` · ${c.appraisalRef}` : ''} · {c.basis}
            </Small>
            {c.status === 'Effective' && c.letterMode !== 'Attach signed letter' ? (
              <Letter title={`${c.letterType} ${c.letterRef}`} onPress={() => letter(renderPromotionLetter, c)} />
            ) : null}
            {c.status === 'Effective' && c.letterMode === 'Attach signed letter' ? (
              <View style={{ alignSelf: 'flex-start' }}>
                <Badge label={c.letterFile} tone="muted" />
              </View>
            ) : null}
          </Item>
        ))}
      </Group>

      <Group title="Transfers" count={transfers.length}>
        {transfers.map((c) => (
          <Item
            key={c.id}
            id={c.id}
            badges={
              <>
                <Badge label={c.type} tone="muted" />
                <Badge label={c.status} tone={caseBadgeTone(c.status)} />
              </>
            }
            when={`Effective ${c.effectiveFrom}`}>
            <Line>
              {c.fromDept}, {c.fromBranch} → {c.toDept}, {c.toBranch}
              {c.toManager ? ` · reports to ${c.toManager}` : ''}
              {c.newDesignation ? ` · ${c.newDesignation}` : ''}
            </Line>
            <Small>
              {c.reason}
              {c.relocationAllowance ? ` · relocation ₹${inr(c.relocationAllowance)}` : ''}
              {c.handoverTo ? ` · handover to ${c.handoverTo}` : ''}
            </Small>
            {c.letterRef ? (
              <Letter title={`Transfer letter ${c.letterRef}`} onPress={() => letter(renderTransferLetter, c)} />
            ) : null}
          </Item>
        ))}
      </Group>

      <Group title="Warnings" count={warnings.length}>
        {warnings.map((c) => (
          <Item
            key={c.id}
            id={c.id}
            badges={
              <>
                <Badge label={c.severity} tone={c.severity === 'Level 3 (final)' ? 'danger' : 'muted'} />
                <Badge label={c.status} tone={caseBadgeTone(c.status)} />
              </>
            }
            when={`Issued ${c.issuedOn} by ${c.issuedBy}`}>
            <Line>
              {c.type} · {c.category} · incident {c.incidentDate}
            </Line>
            <Small>{c.description}</Small>
            {c.improvementPlan ? (
              <Small>
                Improvement plan: {c.improvementPlan} · review {c.reviewDate}
              </Small>
            ) : null}
            {c.letterRef ? (
              <Letter title={`Letter ${c.letterRef}`} onPress={() => letter(renderWarningLetter, c)} />
            ) : null}
            {c.acknowledged ? (
              <Small>
                ✓ Acknowledged {c.acknowledgedOn}
                {c.employeeComment ? ` — "${c.employeeComment}"` : ''}
              </Small>
            ) : (
              <View style={{ alignSelf: 'flex-start' }}>
                <Badge label="Awaiting employee acknowledgement" tone="danger" />
              </View>
            )}
          </Item>
        ))}
      </Group>

      <Group title="Resignation & exit" count={resignations.length + terminations.length}>
        {resignations.map((r) => (
          <Item
            key={r.id}
            id={r.id}
            badges={<Badge label={r.stage} tone={stageBadge(r.stage)} />}
            when={`Applied ${fmtDate(r.appliedOn)}`}>
            <Line>
              Resignation · requested last working day {fmtDate(r.requestedLwd)}
              {r.noticeEnd ? ` · notice ends ${fmtDate(r.noticeEnd)}` : ''}
            </Line>
            <Small>{r.reason}</Small>
          </Item>
        ))}
        {terminations.map((c) => (
          <Item
            key={c.id}
            id={c.id}
            danger
            badges={
              <>
                <Badge label={c.type} tone="danger" />
                <Badge label={c.status} tone={caseBadgeTone(c.status)} />
              </>
            }
            when={`LWD ${c.lastWorkingDay}`}>
            <Small>
              {c.reason} · {c.noticeMode} · approvals {c.approvals.filter((a) => a.decision === 'Approved').length}/3
            </Small>
            {c.letterRef ? (
              <Letter title={`Letter ${c.letterRef}`} onPress={() => letter(renderTerminationLetter, c)} />
            ) : null}
          </Item>
        ))}
      </Group>

      <Group title="Referrals made" count={referrals.length}>
        {referrals.map((r) => (
          <Item
            key={r.id}
            id={r.id}
            badges={<Badge label={r.status} tone={caseBadgeTone(r.status)} />}
            when={r.createdOn}>
            <Line>
              {r.candidate} · {r.jobTitle}
              {r.bonusEligible
                ? ` · bonus ₹${inr(r.bonusAmount)}${r.bonusPaidOn ? ` paid ${r.bonusPaidOn}` : ''}`
                : ''}
            </Line>
          </Item>
        ))}
      </Group>

      <Group title="Insurance & retirement" count={insurance.length + retirements.length}>
        {insurance.map((i) => (
          <Item
            key={i.id}
            id={i.id}
            badges={<Badge label={i.type} tone="muted" />}
            when={`${i.validFrom} → ${i.validTo}`}>
            <Line>
              {i.insurer} · policy {i.policyNumber} · sum insured ₹{inr(i.amount)}
            </Line>
            <Small>
              Nominee {i.nominee} ({i.nomineeRelation}) · premium ₹{inr(i.premium)}
              {i.deduction ? ` · employee share ₹${inr(i.deduction)}/month` : ''}
            </Small>
          </Item>
        ))}
        {retirements.map((r) => (
          <Item
            key={r.empId + r.retiredOn}
            badges={<Badge label={r.reason} tone="muted" />}
            when={`Retired ${r.retiredOn}`}>
            <Line>
              {r.reEngaged
                ? `Re-engaged on contract for ${r.contractMonths} months from ${r.contractFrom} at ₹${inr(r.contractCtc ?? 0)}`
                : 'Superannuation processed'}{' '}
              · {r.note}
            </Line>
          </Item>
        ))}
      </Group>
    </>
  );
}
