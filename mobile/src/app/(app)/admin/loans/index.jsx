import { useWebAccess } from '@/features/finance/access';
import { LoansScreen } from '@/features/finance/LoansScreen';
import { LOAN_SCREEN } from '@/features/finance/loans';
import { NoAccess } from '@/features/finance/parts';
import { useScreenAccess } from '@/lib/access';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

/** Employee Loans (web /org/finance, "Employee Loans" tab). */
export default function AdminLoansScreen() {
  const me = useCurrentUser();
  const access = useWebAccess('/org/finance', 'payroll');
  // Web FinanceView: the Employee Loans tab needs View on its screen.
  const canView = useScreenAccess(LOAN_SCREEN).can('View');
  if (!access.ok) return <NoAccess title="Employee Loans" reason={access.reason} role={me.role} />;
  if (!canView) return <NoAccess title="Employee Loans" reason="permission" role={me.role} />;
  return <LoansScreen mode="finance" />;
}
