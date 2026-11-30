import { useWebAccess } from '@/features/finance/access';
import { NewClaim } from '@/features/finance/NewClaim';
import { NoAccess } from '@/features/finance/parts';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

export default function NewClaimScreen() {
  const me = useCurrentUser();
  const access = useWebAccess('/emp/reimbursements', 'expense');
  if (!access.ok) return <NoAccess title="Raise a reimbursement claim" reason={access.reason} role={me.role} />;
  return <NewClaim />;
}
