import { useLocalSearchParams } from 'expo-router';
import { useWebAccess } from '@/features/finance/access';
import { LoanSchedule } from '@/features/finance/LoanSchedule';
import { NoAccess } from '@/features/finance/parts';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

export default function AdminLoanScreen() {
  const { id } = useLocalSearchParams();
  const me = useCurrentUser();
  const access = useWebAccess('/org/finance', 'payroll');
  if (!access.ok) return <NoAccess title="Loan" reason={access.reason} role={me.role} />;
  return <LoanSchedule id={String(id)} mode="finance" />;
}
