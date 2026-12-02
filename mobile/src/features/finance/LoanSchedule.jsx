import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Card, Muted, Row } from '@/ui/components';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { renderTemplate, templatesOf } from '@/web/features/organization/data/doc-master';
import { recordEmi } from '@/web/features/payroll/data/loans-data';
import { inr } from '@/web/lib/store';
import { loanBadge, useLoanRows } from './loans';
import { Panel, Strong, Wrap } from './parts';

function printForm(view) {
  const t = templatesOf('Loan / Advance Form')[0];
  if (!t) {
    Alert.alert('Loan form', 'No Loan / Advance form template in Doc Master');
    return;
  }
  renderTemplate(
    t,
    {
      employee_name: view.employee,
      employee_id: view.empId,
      loan_type: view.kind,
      amount: inr(view.amount),
      tenure: String(view.tenureMonths),
      emi: inr(view.emi),
      purpose: view.purpose,
      first_emi: view.firstEmiPeriod,
      date: new Date().toLocaleDateString('en-IN'),
    },
    {
      columns: ['Period', 'EMI', 'Principal', 'Balance'],
      rows: view.schedule.map((s) => [s.period, inr(s.emi), inr(s.principal), inr(s.balance)]),
    },
  );
}

/** Recovery schedule of one loan (web LoansTab "Schedule" dialog). */
export function LoanSchedule({ id, mode }) {
  const { me, rows, canProcess, canExport } = useLoanRows(mode);
  // How a manual recovery was received — only an actual payroll deduction may be recorded as "Payroll".
  const [recVia, setRecVia] = useState('Cash');
  const view = rows.find((l) => l.id === id);
  if (!view)
    return (
      <Page>
        <Header title={id} />
        <Muted>Loan {id} not found.</Muted>
      </Page>
    );
  // Web LoansTab: manual recovery needs Process on loan-requests.
  const recording = canProcess && view.status === 'Disbursed';

  return (
    <Page>
      <Header title={view.id} />
      <Card style={{ gap: 8 }}>
        <Strong style={{ fontSize: 17 }}>
          {view.id} · {view.employee}
        </Strong>
        <Muted>
          {view.kind} of {inr(view.amount)} · {view.purpose} · applied {view.appliedOn}
          {view.approvedBy ? ` · approved by ${view.approvedBy}` : ''}
          {view.disbursedOn ? ` · disbursed ${view.disbursedOn}` : ''}
        </Muted>
        <Wrap>
          <Badge label={view.status} tone={loanBadge(view.status)} />
        </Wrap>
        {canExport ? (
          <Button title="Loan form / sanction letter (Doc Master)" variant="outline" onPress={() => printForm(view)} />
        ) : null}
      </Card>
      {recording ? (
        <Card style={{ gap: 8 }}>
          <Select
            label="Manual recovery received via"
            value={recVia}
            onChange={setRecVia}
            options={[
              { value: 'Cash', label: 'Cash' },
              { value: 'Bank', label: 'Bank transfer' },
            ]}
          />
          <Muted style={{ fontSize: 12 }}>Payroll deductions post automatically when the run is paid.</Muted>
        </Card>
      ) : null}
      {view.schedule.map((s) => (
        <Card key={s.period} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
            <Strong>{s.period}</Strong>
            <Badge label={s.paid ? s.via : 'Due'} tone={s.paid ? 'primary' : 'muted'} />
          </View>
          <Row label="EMI" value={inr(s.emi)} />
          <Row label="Principal" value={inr(s.principal)} />
          <Row label="Interest" value={inr(s.interest)} />
          <Row label="Balance" value={inr(s.balance)} />
          <Row label="Recovered via" value={s.paid ? s.via : 'Due'} />
          {recording && !s.paid ? (
            <Button
              title="Mark recovered"
              variant="outline"
              onPress={() => {
                recordEmi(view.id, s.period, recVia, me);
                Alert.alert('Loans & Salary Advances', `EMI ${s.period} recorded as recovered via ${recVia}`);
              }}
            />
          ) : null}
        </Card>
      ))}
      <Panel title="History">
        {view.history.map((h, i) => (
          <Muted key={i} style={{ fontSize: 12 }}>
            {h.at} · {h.by} — {h.action}
          </Muted>
        ))}
      </Panel>
    </Page>
  );
}
