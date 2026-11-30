import { Alert, Text, View } from 'react-native';
import { Button, Card, Muted, Row } from '@/ui/components';
import { Badge, ItemCard } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { inr } from '@/web/features/finance/data/finance-data';
import { exportPayslipPdf } from '@/web/lib/export-utils';
import { Heading, Section } from './parts';

/** A component table with its total (web: Earnings / Deductions). */
function Components({ title, rows, totalLabel, total, danger }) {
  const c = useColors();
  return (
    <Section title={title}>
      {rows.map((r) => (
        <Row key={r.label} label={r.label} value={inr(r.amount)} />
      ))}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 }}>
        <Text style={{ color: c.text, fontWeight: '700' }}>{totalLabel}</Text>
        <Text style={{ color: danger ? c.danger : c.primary, fontWeight: '800' }}>{inr(total)}</Text>
      </View>
    </Section>
  );
}

export default function PayrollTab({ record }) {
  const c = useColors();
  const { employee, p } = record;
  const { earnings, deductions, bank, statutory, payslips } = p.payroll;
  const totalEarnings = earnings.reduce((s, e) => s + e.amount, 0);
  const totalDeductions = deductions.reduce((s, e) => s + e.amount, 0);

  const download = (s) => {
    const ok = exportPayslipPdf({
      employee: {
        name: employee.name,
        id: employee.id,
        role: employee.role,
        dept: employee.dept,
        branch: employee.branch,
      },
      statutory: [
        { label: 'PAN', value: statutory.pan },
        { label: 'UAN', value: statutory.uan },
        { label: 'Bank', value: `${bank.bankName} · ${bank.accountNo}` },
      ],
      period: s.period,
      earnings,
      deductions,
      net: s.net,
      status: s.status,
    });
    if (!ok) Alert.alert('Payslip', 'The payslip PDF could not be created.');
  };

  return (
    <>
      <Components title="Earnings (Monthly)" rows={earnings} totalLabel="Gross Earnings" total={totalEarnings} />
      <Components
        title="Deductions (Monthly)"
        rows={deductions}
        totalLabel="Total Deductions"
        total={totalDeductions}
        danger
      />

      <Card>
        <Muted style={{ fontSize: 12, textTransform: 'uppercase' }}>Net Take-home (Monthly)</Muted>
        <Text style={{ color: c.primary, fontSize: 24, fontWeight: '800' }}>
          {inr(totalEarnings - totalDeductions)}
        </Text>
        <View>
          <Row label="Annual CTC" value={record.ctcDisplay} />
          <Row label="Payment Mode" value={bank.mode} />
        </View>
      </Card>

      <Section title="Bank Account">
        <Row label="Bank" value={bank.bankName} />
        <Row label="Account Number" value={bank.accountNo} />
        <Row label="IFSC" value={bank.ifsc} />
        <Row label="Mode" value={bank.mode} />
      </Section>

      <Heading>Payslip History</Heading>
      {payslips.length === 0 ? <Muted>No payslips on record.</Muted> : null}
      {payslips.map((s) => (
        <ItemCard
          key={s.period}
          title={s.period}
          badge={<Badge label={s.status} tone={s.status === 'Paid' ? 'success' : 'warning'} />}
          lines={[`Gross ${inr(s.gross)} · Deductions ${inr(s.deductions)}`, `Net Pay ${inr(s.net)}`]}>
          <View style={{ marginTop: 8 }}>
            <Button title="PDF" variant="outline" onPress={() => download(s)} />
          </View>
        </ItemCard>
      ))}
    </>
  );
}
