import { useLocalSearchParams } from 'expo-router';
import { useWebAccess } from '@/features/finance/access';
import { MyPolicy } from '@/features/finance/InsuranceDetail';
import { NoAccess } from '@/features/finance/parts';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { insuranceStore } from '@/web/features/finance/data/claims-data';

export default function MyPolicyScreen() {
  const { id } = useLocalSearchParams();
  const user = useCurrentUser();
  const me = useCurrentEmployee();
  const access = useWebAccess('/emp/reimbursements', 'expense');
  const policy = insuranceStore.use().find((p) => p.id === String(id) && p.empId === me.id);
  if (!access.ok) return <NoAccess title="Insurance policy" reason={access.reason} role={user.role} />;
  return (
    <Page>
      <Header title={String(id)} />
      {policy ? <MyPolicy policy={policy} /> : <Muted>Policy {String(id)} not found.</Muted>}
    </Page>
  );
}
