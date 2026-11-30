import { useState } from 'react';
import { useWebAccess } from '@/features/finance/access';
import { NoAccess } from '@/features/finance/parts';
import { EsiYtdStatement, PfYtdStatement, YtdSummary } from '@/features/tax/YtdReport';
import { ChipRow } from '@/ui/ChipRow';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';

const TABS = [
  { value: 'ytd', label: 'YTD Report', Body: YtdSummary },
  { value: 'pf', label: 'PF YTD Statement', Body: PfYtdStatement },
  { value: 'esi', label: 'ESI YTD Statement', Body: EsiYtdStatement },
];

/** YTD Reports (web /emp/ytd). */
export default function YtdScreen() {
  const user = useCurrentUser();
  const me = useCurrentEmployee();
  const access = useWebAccess('/emp/ytd', 'payroll');
  const [tab, setTab] = useState('ytd');
  if (!access.ok) return <NoAccess title="YTD Reports" reason={access.reason} role={user.role} />;
  const { Body } = TABS.find((t) => t.value === tab);
  return (
    <Page>
      <Header title="YTD Reports" />
      <Muted>
        Your full year-to-date payroll transparency — income, deductions, days worked, net pay and PF contributions.
      </Muted>
      <ChipRow value={tab} onChange={setTab} options={TABS} />
      <Body emp={me} />
    </Page>
  );
}
