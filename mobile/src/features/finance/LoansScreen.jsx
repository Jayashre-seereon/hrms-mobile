import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BarList } from '@/ui/charts';
import { Button, Card, Muted } from '@/ui/components';
import { StatTile } from '@/ui/dashboard';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { LOAN_RULES, outstandingOf } from '@/web/features/payroll/data/loans-data';
import { inr } from '@/web/lib/store';
import { ApplyLoanSheet } from './ApplyLoanSheet';
import { loanBadge, useLoanRows } from './loans';
import { Buttons, Heading, Panel, Tiles } from './parts';

const STATUSES = ['Applied', 'HR approved', 'Approved', 'Disbursed', 'Closed', 'Rejected', 'Cancelled'];

/** Loans & Salary Advances, employee self-service (web LoansTab, mode "employee"). */
export function LoansScreen() {
  const router = useRouter();
  const { rows, canCreate } = useLoanRows();
  const [open, setOpen] = useState(false);
  const outstanding = rows.filter((l) => l.status === 'Disbursed').reduce((t, l) => t + outstandingOf(l), 0);
  const byStatus = STATUSES.map((s) => ({ name: s, value: rows.filter((l) => l.status === s).length })).filter(
    (d) => d.value,
  );
  const total = byStatus.reduce((s, d) => s + d.value, 0);
  const schedule = (id) => router.push(`/my-loans/${encodeURIComponent(id)}`);

  return (
    <Page>
      <Header title="Loans & Advances" />
      <Heading style={{ fontSize: 19 }}>Loans &amp; Salary Advances</Heading>
      <Muted>
        Loan ≤ {LOAN_RULES.maxGrossMultiple} × gross, tenure ≤ {LOAN_RULES.maxTenureMonths} months · advance ≤ 1 month
        gross, recovered from next month&apos;s salary · EMI posts to payroll automatically; balance recovered from
        F&amp;F.
      </Muted>
      {canCreate ? (
        <Buttons>
          <Button title="Apply for loan / advance" onPress={() => setOpen(true)} />
        </Buttons>
      ) : null}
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
      {rows.map((l) => (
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
          ]}>
          <View style={{ marginTop: 6 }}>
            <Buttons>
              <Button title="Schedule" variant="outline" onPress={() => schedule(l.id)} />
            </Buttons>
          </View>
        </ItemCard>
      ))}

      <Panel title="Applications by status" subtitle="Your loans & advances">
        <BarList data={byStatus} format={(v) => `${v} (${total ? Math.round((v / total) * 100) : 0}%)`} />
      </Panel>

      {canCreate ? <ApplyLoanSheet visible={open} onClose={() => setOpen(false)} /> : null}
    </Page>
  );
}
