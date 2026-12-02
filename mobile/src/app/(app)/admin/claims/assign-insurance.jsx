import { INSURANCE } from '@/features/employees/screens';
import { useWebAccess } from '@/features/finance/access';
import { AssignInsurance } from '@/features/finance/AssignInsurance';
import { NoAccess } from '@/features/finance/parts';
import { useScreenAccess } from '@/lib/access';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

export default function AssignInsuranceScreen() {
  const me = useCurrentUser();
  const access = useWebAccess('/org/claims', 'expense');
  const canCreate = useScreenAccess(INSURANCE).can('Create');
  if (!access.ok) return <NoAccess title="Assign insurance" reason={access.reason} role={me.role} />;
  if (!canCreate)
    return <NoAccess title="Assign insurance" reason="permission" role={me.role} />;
  return <AssignInsurance />;
}
