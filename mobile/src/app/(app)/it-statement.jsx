import { useWebAccess } from '@/features/finance/access';
import { NoAccess } from '@/features/finance/parts';
import { ItStatement } from '@/features/tax/ItStatement';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';

/** IT Statement (web /emp/it-statement). */
export default function ItStatementScreen() {
  const user = useCurrentUser();
  const me = useCurrentEmployee();
  const access = useWebAccess('/emp/it-statement', 'payroll');
  if (!access.ok) return <NoAccess title="IT Statement" reason={access.reason} role={user.role} />;
  return (
    <Page>
      <Header title="IT Statement" />
      <Muted>Section-wise tax computation for the financial year — expand any section to see its components.</Muted>
      <ItStatement emp={me} />
    </Page>
  );
}
