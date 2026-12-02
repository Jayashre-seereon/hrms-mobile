import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { RUN_STATUSES, listPayrollRuns } from '@/api/admin/payroll';
import { useAccess } from '@/lib/access';
import { Card, Muted } from '@/ui/components';
import { Badge, Fab, Header, ItemCard, Page, QueryList, Select } from '@/ui/kit';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { useColors } from '@/ui/theme';

const money = (v) =>
  v == null || v === '' || Number.isNaN(Number(v)) ? '—' : `₹${Math.round(Number(v)).toLocaleString('en-IN')}`;
const RUN_TONE = {
  Draft: 'muted',
  'Checks Failed': 'danger',
  'Checks Passed': 'success',
  'Pending Approval': 'warning',
  Approved: 'primary',
  Processed: 'primary',
  Paid: 'success',
  Rejected: 'danger',
};

/**
 * The Finance page's tabs (web FinanceView): each one needs View on its own screen of the role permission screen.
 * Payroll runs = "payroll-run", Payslips, Employee Loans, Wage & Statutory Policy.
 */
const FINANCE_SCREENS = {
  runs: 'payroll.finance.payroll-run',
  payslips: 'payroll.finance.payslips',
  loans: 'payroll.finance.loan-requests',
  policy: 'payroll.finance.wage-statutory-policy',
};

/** Shortcuts to the other payroll screens (payslips, loans, adjustments, policy, salary components / preview). */
function PayrollLinks() {
  const c = useColors();
  const router = useRouter();
  const { can, canScreen } = useAccess();
  const links = [
    { label: 'Payslips', href: '/admin/payslips', show: canScreen(FINANCE_SCREENS.payslips, 'View') },
    { label: 'Employee Loans', href: '/admin/loans', show: canScreen(FINANCE_SCREENS.loans, 'View') },
    // Adjustments belong to a payroll run (web: RunDetail → Adjustments).
    { label: 'Adjustments', href: '/admin/payroll/adjustments', show: canScreen(FINANCE_SCREENS.runs, 'View') },
    { label: 'Policy', href: '/admin/payroll/policy', show: canScreen(FINANCE_SCREENS.policy, 'View') },
    { label: 'Salary components', href: '/admin/payroll/salary-components', show: can('payroll.view') },
    { label: 'Salary preview', href: '/admin/payroll/salary-preview', show: can('payroll.view') },
  ].filter((l) => l.show);
  if (!links.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {links.map((l) => (
        <Pressable
          key={l.href}
          onPress={() => router.push(l.href)}
          style={({ pressed }) => ({
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.card,
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 6,
            opacity: pressed ? 0.7 : 1,
          })}>
          <Text style={{ color: c.primary, fontWeight: '600', fontSize: 13 }}>{l.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Payroll runs list (web: PayrollRunsTab.jsx). Tap a run for checks, approvals, processing and payment. */
export default function PayrollRunsScreen() {
  const router = useRouter();
  const { canScreen } = useAccess();
  const canViewRuns = canScreen(FINANCE_SCREENS.runs, 'View');
  const canCreateRun = canScreen(FINANCE_SCREENS.runs, 'Create');
  const anyFinance = Object.values(FINANCE_SCREENS).some((screen) => canScreen(screen, 'View'));
  const [status, setStatus] = useState('all');
  const q = useQuery({
    queryKey: ['admin', 'payroll-runs', status],
    queryFn: () => listPayrollRuns({ status }),
    enabled: canViewRuns,
  });
  if (!canViewRuns)
    return (
      <Page>
        <Header title="Payroll" />
        <CompanyScopeNotice />
        {anyFinance ? (
          <PayrollLinks />
        ) : (
          <Card>
            <Muted>You do not have access to any Payroll screen. Ask your administrator for permission.</Muted>
          </Card>
        )}
      </Page>
    );
  return (
    <View style={{ flex: 1 }}>
      <Header title="Payroll runs" />
      <QueryList
        query={q}
        empty={`No payroll runs yet.${canCreateRun ? ' Lock the month’s attendance, then create one with +.' : ''}`}
        header={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <CompanyScopeNotice />
            <PayrollLinks />
            <Select
              label="Status"
              value={status}
              onChange={setStatus}
              options={[{ label: 'All statuses', value: 'all' }, ...RUN_STATUSES.map((s) => ({ label: s, value: s }))]}
            />
            <Muted>Tap a run to check, approve, process or pay it.</Muted>
          </View>
        }
        renderItem={(r) => (
          <ItemCard
            title={r.title || String(r.period ?? 'Payroll run')}
            badge={<Badge label={r.status} tone={RUN_TONE[r.status]} />}
            lines={[
              r.pay_date ? `Pay date ${r.pay_date}` : null,
              [
                (r.employees ?? r.totals?.employees) != null ? `${r.employees ?? r.totals.employees} employees` : null,
                (r.gross ?? r.totals?.gross) != null ? `Gross ${money(r.gross ?? r.totals?.gross)}` : null,
                (r.net ?? r.totals?.net) != null ? `Net ${money(r.net ?? r.totals?.net)}` : null,
              ]
                .filter(Boolean)
                .join(' · '),
              r.prepared_by?.name ? `Prepared by ${r.prepared_by.name}` : null,
            ]}
            onPress={() => router.push(`/admin/payroll-runs/${encodeURIComponent(String(r.id))}`)}
          />
        )}
      />
      {canCreateRun ? <Fab onPress={() => router.push('/admin/payroll/new-run')} /> : null}
    </View>
  );
}
