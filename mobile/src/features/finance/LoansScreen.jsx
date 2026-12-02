import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { BarList } from '@/ui/charts';
import { Button, Card, Muted } from '@/ui/components';
import { StatTile } from '@/ui/dashboard';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import {
  canDecideLoan,
  decideLoan,
  disburseLoan,
  LOAN_RULES,
  loanStageOf,
  outstandingOf,
} from '@/web/features/payroll/data/loans-data';
import { inr } from '@/web/lib/store';
import { ApplyLoanSheet } from './ApplyLoanSheet';
import { loanBadge, useLoanRows } from './loans';
import { Buttons, Heading, Panel, Tiles } from './parts';

const STATUSES = ['Applied', 'HR approved', 'Approved', 'Disbursed', 'Closed', 'Rejected', 'Cancelled'];

/** Loans & Salary Advances: Finance view and employee self-service (web LoansTab, mode "finance" | "employee"). */
export function LoansScreen({ mode = 'finance' }) {
  const router = useRouter();
  const { me, rows, canCreate, canApprove, canReject, canProcess } = useLoanRows(mode);
  const [open, setOpen] = useState(false);
  const outstanding = rows.filter((l) => l.status === 'Disbursed').reduce((t, l) => t + outstandingOf(l), 0);
  const byStatus = STATUSES.map((s) => ({ name: s, value: rows.filter((l) => l.status === s).length })).filter(
    (d) => d.value,
  );
  const total = byStatus.reduce((s, d) => s + d.value, 0);
  const act = (r) => Alert.alert('Loans & Salary Advances', r.message);
  const schedule = (id) =>
    router.push(`${mode === 'employee' ? '/my-loans' : '/admin/loans'}/${encodeURIComponent(id)}`);

  return (
    <Page>
      <Header title={mode === 'employee' ? 'Loans & Advances' : 'Employee Loans'} />
      <Heading style={{ fontSize: 19 }}>Loans &amp; Salary Advances</Heading>
      <Muted>
        Loan ≤ {LOAN_RULES.maxGrossMultiple} × gross, tenure ≤ {LOAN_RULES.maxTenureMonths} months · advance ≤ 1 month
        gross, recovered from next month&apos;s salary · EMI posts to payroll automatically; balance recovered from
        F&amp;F.
      </Muted>
      <Buttons>
        {mode === 'finance' ? (
          <Button title="Form templates" variant="outline" onPress={() => router.push('/admin/masters')} />
        ) : null}
        {canCreate ? (
          <Button
            title={mode === 'employee' ? 'Apply for loan / advance' : 'New application'}
            onPress={() => setOpen(true)}
          />
        ) : null}
      </Buttons>
      <Tiles>
        <StatTile icon="documents-outline" label="Applications" value={rows.length} />
        <StatTile
          icon="hourglass-outline"
          label="Awaiting approval"
          value={rows.filter((l) => l.status === 'Applied' || l.status === 'HR approved').length}
          tone="gold"
        />
        <StatTile
          icon="repeat-outline"
          label="Under recovery"
          value={rows.filter((l) => l.status === 'Disbursed').length}
        />
        <StatTile icon="wallet-outline" label="Outstanding principal" value={inr(outstanding)} tone="info" />
      </Tiles>

      {rows.length === 0 ? (
        <Card>
          <Muted>No loans or advances yet.</Muted>
        </Card>
      ) : null}
      {rows.map((l) => {
        const stage = loanStageOf(l);
        // Whose turn it is (approval chain) and whether the role holds the action.
        const turn = mode === 'finance' && canDecideLoan(l, me);
        const decides = turn && (canApprove || canReject);
        return (
          <ItemCard
            key={l.id}
            title={l.employee}
            badge={<Badge label={l.status} tone={loanBadge(l.status)} />}
            onPress={() => schedule(l.id)}
            lines={[
              `${l.id} · ${l.empId}`,
              `${l.kind} · ${inr(l.amount)}`,
              `EMI × tenure ${inr(l.emi)} × ${l.tenureMonths} · First EMI ${l.firstEmiPeriod}`,
              `Outstanding ${inr(outstandingOf(l))}`,
              l.approvedBy || l.rejectedBy
                ? `${l.status === 'Rejected' ? `by ${l.rejectedBy ?? l.approvedBy}` : `by ${l.approvedBy}`}${l.approvedOn ? ` · ${l.approvedOn}` : ''}`
                : null,
              mode === 'finance' && stage && !turn ? `Awaiting ${stage.stage}` : null,
            ]}>
            <View style={{ marginTop: 6 }}>
              <Buttons>
                <Button title="Schedule" variant="outline" onPress={() => schedule(l.id)} />
                {decides && canApprove ? (
                  <Button title="Approve" onPress={() => act(decideLoan(l.id, me, true))} />
                ) : null}
                {decides && canReject ? (
                  <Button
                    title="Reject"
                    variant="outline"
                    onPress={() => act(decideLoan(l.id, me, false, 'Does not meet policy'))}
                  />
                ) : null}
                {mode === 'finance' && canProcess && l.status === 'Approved' ? (
                  <Button title="Disburse" onPress={() => act(disburseLoan(l.id, me))} />
                ) : null}
              </Buttons>
            </View>
          </ItemCard>
        );
      })}

      <Panel title="Applications by status" subtitle={mode === 'employee' ? 'Your loans & advances' : 'All employees'}>
        <BarList data={byStatus} format={(v) => `${v} (${total ? Math.round((v / total) * 100) : 0}%)`} />
      </Panel>

      {canCreate ? <ApplyLoanSheet visible={open} onClose={() => setOpen(false)} mode={mode} /> : null}
    </Page>
  );
}
