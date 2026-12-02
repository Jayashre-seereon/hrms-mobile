import { useWebAccess } from '@/features/finance/access';
import { LoansScreen } from '@/features/finance/LoansScreen';
import { NoAccess } from '@/features/finance/parts';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

/** Loans & Advances, self-service (web /emp/loans). */
export default function MyLoansScreen() {
  const me = useCurrentUser();
  const access = useWebAccess('/emp/loans', 'payroll');
  if (!access.ok) return <NoAccess title="Loans & Advances" reason={access.reason} role={me.role} />;
  return <LoansScreen mode="employee" />;
}
