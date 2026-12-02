import { useLocalSearchParams } from 'expo-router';
import { useWebAccess } from '@/features/finance/access';
import { LoanSchedule } from '@/features/finance/LoanSchedule';
import { LOAN_SCREEN } from '@/features/finance/loans';
import { NoAccess } from '@/features/finance/parts';
import { useScreenAccess } from '@/lib/access';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

export default function AdminLoanScreen() {
  const { id } = useLocalSearchParams();
  const me = useCurrentUser();
  const access = useWebAccess('/org/finance', 'payroll');
  const canView = useScreenAccess(LOAN_SCREEN).can('View');
  if (!access.ok) return <NoAccess title="Loan" reason={access.reason} role={me.role} />;
  if (!canView) return <NoAccess title="Loan" reason="permission" role={me.role} />;
  return <LoanSchedule id={String(id)} mode="finance" />;
}
