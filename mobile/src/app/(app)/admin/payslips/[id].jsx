import { useLocalSearchParams } from 'expo-router';
import { useWebAccess } from '@/features/finance/access';
import { NoAccess, Strong } from '@/features/finance/parts';
import { PAYSLIP_SCREEN, usePayslipEmployees, usePayslipRuns } from '@/features/finance/payslips';
import { useScreenAccess } from '@/lib/access';
import { PayslipBreakdown } from '@/features/tax/PayslipBreakdown';
import { Card, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

/** One employee's payslip working inside a run (web Payslips tab "View" dialog). `id` is the employee id. */
export default function AdminPayslipScreen() {
  const { id, run: runId } = useLocalSearchParams();
  const me = useCurrentUser();
  const access = useWebAccess('/org/finance', 'payroll');
  const canView = useScreenAccess(PAYSLIP_SCREEN).can('View');
  // Same real employee details as the list (web passes the enriched row to its View dialog).
  const { enrich } = usePayslipEmployees(access.ok && canView);
  const slip = enrich(
    usePayslipRuns()
      .find((r) => r.id === String(runId))
      ?.lines.find((l) => l.empId === String(id)),
  );
  if (!access.ok) return <NoAccess title="Payslip" reason={access.reason} role={me.role} />;
  if (!canView) return <NoAccess title="Payslip" reason="permission" role={me.role} />;
  return (
    <Page>
      <Header title="Payslip" />
      {slip ? (
        <>
          <Card style={{ gap: 4 }}>
            <Strong style={{ fontSize: 17 }}>
              {slip.name} · {slip.periodLabel}
            </Strong>
            <Muted>
              {slip.empId} · {slip.designation}
            </Muted>
          </Card>
          <PayslipBreakdown slip={slip} />
        </>
      ) : (
        <Muted>Payslip not found.</Muted>
      )}
    </Page>
  );
}
