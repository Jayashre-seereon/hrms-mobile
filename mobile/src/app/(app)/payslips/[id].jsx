import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { downloadAndShareMyPayslip, employeeIdOf, getMyPayslip, money } from '@/api/payslips';
import { useWebAccess } from '@/features/finance/access';
import { NoAccess } from '@/features/finance/parts';
import { Fields, Section } from '@/features/profile/parts';
import { errorMessage } from '@/lib/api';
import { useSession } from '@/store/session';
import { Button, Card, Loading, Muted, Row } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { payslipView } from '@/web/features/payroll/data/my-payslip';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

/** Earnings or deductions: one line per item, then the total in bold. */
function AmountSection({ title, rows, totalLabel, total }) {
  const c = useColors();
  return (
    <Section title={title}>
      {rows.length ? (
        rows.map(([label, amount], i) => <Row key={`${label}-${i}`} label={label} value={money(amount)} />)
      ) : (
        <Muted style={{ paddingVertical: 8 }}>None</Muted>
      )}
      <View style={styles.total}>
        <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{totalLabel}</Text>
        <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{money(total)}</Text>
      </View>
    </Section>
  );
}

/**
 * One payslip month (web My Payslips "View"): net pay, earnings, deductions, attendance and the bank it was paid
 * into, from GET /me/payslips?month=YYYY-MM; then download the PDF (GET /me/payslips/download) and share/open it.
 */
export default function PayslipDetailScreen() {
  const c = useColors();
  const { id, label } = useLocalSearchParams();
  const month = String(id);
  const user = useCurrentUser();
  const employeeId = employeeIdOf(useSession((s) => s.me));
  // Same guard as the list (web EmployeeShell on /emp/payslips): a deep link must not bypass it.
  const access = useWebAccess('/emp/payslips', 'payroll');
  const slip = useQuery({
    queryKey: ['payslips', 'slip', month, employeeId],
    queryFn: () => getMyPayslip(month, employeeId),
    enabled: Boolean(employeeId) && access.ok,
  });
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      await downloadAndShareMyPayslip(month, employeeId);
    } catch (e) {
      Alert.alert('Payslip', errorMessage(e, 'Could not download the salary slip.'));
    } finally {
      setBusy(false);
    }
  };
  if (!access.ok) return <NoAccess title="Payslip" reason={access.reason} role={user.role} />;
  const v = slip.data ? payslipView(slip.data) : null;
  return (
    <Page onRefresh={() => slip.refetch()} refreshing={slip.isRefetching}>
      <Header title={v?.title || label || month} />
      {!employeeId ? (
        <Muted>Your login is not linked to an employee record, so payslips cannot be loaded.</Muted>
      ) : slip.isPending ? (
        <Loading />
      ) : slip.isError ? (
        <Muted>{errorMessage(slip.error, 'Could not load the payslip.')}</Muted>
      ) : (
        <>
          <Button title="Download / share PDF" icon="download-outline" onPress={download} loading={busy} />
          <Card style={{ gap: 4 }}>
            <Muted style={{ fontSize: 12, fontWeight: '600', letterSpacing: 0.6 }}>NET PAY</Muted>
            <Text style={{ color: c.text, fontSize: 30, fontWeight: '800' }}>{money(v.net)}</Text>
            {v.paidOn ? <Muted>{`Paid on ${v.paidOn}`}</Muted> : null}
            <View style={[styles.split, { borderTopColor: c.border }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Muted style={{ fontSize: 12 }}>Gross earnings</Muted>
                <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{money(v.gross)}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Muted style={{ fontSize: 12 }}>Total deductions</Muted>
                <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{money(v.totalDeductions)}</Text>
              </View>
            </View>
          </Card>
          <AmountSection title="Earnings" rows={v.earnings} totalLabel="Gross earnings" total={v.gross} />
          <AmountSection
            title="Deductions"
            rows={v.deductions}
            totalLabel="Total deductions"
            total={v.totalDeductions}
          />
          {v.attendance.length ? (
            <Section title="Attendance">
              <Fields items={v.attendance} />
            </Section>
          ) : null}
          {v.bank.length ? (
            <Section title="Paid into">
              <Fields items={v.bank} />
            </Section>
          ) : null}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  total: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingTop: 10 },
  split: { flexDirection: 'row', gap: 12, marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
});
