import { useWebAccess } from '@/features/finance/access';
import { LoansScreen } from '@/features/finance/LoansScreen';
import { NoAccess } from '@/features/finance/parts';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

/** Employee Loans (web /org/finance, "Employee Loans" tab). */
export default function AdminLoansScreen() {
  const me = useCurrentUser();
  const access = useWebAccess('/org/finance', 'payroll');
  if (!access.ok) return <NoAccess title="Employee Loans" reason={access.reason} role={me.role} />;
  return <LoansScreen mode="finance" />;
}
