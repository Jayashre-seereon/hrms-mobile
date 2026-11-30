import { useWebAccess } from '@/features/finance/access';
import { NoAccess } from '@/features/finance/parts';
import { ContributionsCard } from '@/features/tax/ContributionsCard';
import { ItDeclaration } from '@/features/tax/ItDeclaration';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';

/** IT Declaration (web /emp/it-declaration). */
export default function ItDeclarationScreen() {
  const user = useCurrentUser();
  const me = useCurrentEmployee();
  const access = useWebAccess('/emp/it-declaration', 'payroll');
  if (!access.ok) return <NoAccess title="IT Declaration" reason={access.reason} role={user.role} />;
  return (
    <Page>
      <Header title="IT Declaration" />
      <Muted>
        Declare your income and exemptions for the year under the New Tax Regime. Payroll locks declarations once the
        window closes.
      </Muted>
      <ContributionsCard key={`vpf-${me.id}`} empId={me.id} empName={me.name} />
      <ItDeclaration key={`itd-${me.id}`} emp={me} />
    </Page>
  );
}
