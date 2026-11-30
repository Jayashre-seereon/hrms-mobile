import { useLocalSearchParams } from 'expo-router';
import { useScopedIds, useWebAccess } from '@/features/finance/access';
import { OrgPolicy } from '@/features/finance/InsuranceDetail';
import { NoAccess } from '@/features/finance/parts';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { insuranceStore } from '@/web/features/finance/data/claims-data';

export default function AdminPolicyScreen() {
  const { id } = useLocalSearchParams();
  const me = useCurrentUser();
  const access = useWebAccess('/org/claims', 'expense');
  const scopedIds = useScopedIds();
  const policy = insuranceStore.use().find((p) => p.id === String(id) && scopedIds.has(p.empId));
  if (!access.ok) return <NoAccess title="Insurance policy" reason={access.reason} role={me.role} />;
  return (
    <Page>
      <Header title={String(id)} />
      {policy ? <OrgPolicy policy={policy} /> : <Muted>Policy {String(id)} not found.</Muted>}
    </Page>
  );
}
