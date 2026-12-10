import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { employeeIdOf, getMyPayslipMonths, money } from '@/api/payslips';
import { useWebAccess } from '@/features/finance/access';
import { NoAccess } from '@/features/finance/parts';
import { useSession } from '@/store/session';
import { Muted } from '@/ui/components';
import { Header, ItemCard, QueryList, Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

const monthName = (m) =>
  new Date(`${m}-01T00:00:00`).toLocaleDateString([], { month: 'long', year: 'numeric' });
function previousMonth() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export default function PayslipsScreen() {
  const router = useRouter();
  const user = useCurrentUser();
  const employeeId = employeeIdOf(useSession((s) => s.me));
  // Web EmployeeShell: /emp/payslips needs the payroll module and a role that may open the page.
  const access = useWebAccess('/emp/payslips', 'payroll');
  const months = useQuery({
    queryKey: ['payslips', 'months', employeeId],
    queryFn: () => getMyPayslipMonths(employeeId),
    // A blocked page makes no API call (web EmployeeShell).
    enabled: Boolean(employeeId) && access.ok,
    // The web reloads every 30 seconds, so a newly published slip appears by itself.
    refetchInterval: 30000,
    // Web MyPayslipsView also reloads on window focus, even when the list is fresh: here, the app coming back to the
    // foreground (lib/queryClient.js links focus to AppState).
    refetchOnWindowFocus: 'always',
  });
  const [selected, setSelected] = useState(previousMonth);
  // Only a pull shows the spinner, not the silent 30-second reload.
  const [pulling, setPulling] = useState(false);
  const pull = () => {
    setPulling(true);
    months.refetch().finally(() => setPulling(false));
  };
  const all = months.data ?? [];
  const values = [...new Set([selected, ...all.map((m) => m.month)].filter(Boolean))].sort().reverse();
  const options = [{ value: '', label: 'All months' }, ...values.map((m) => ({ value: m, label: monthName(m) }))];
  const visible = selected ? all.filter((m) => m.month === selected) : all;
  if (!access.ok) return <NoAccess title="My payslips" reason={access.reason} role={user.role} />;
  return (
    <>
      <Header title="My payslips" />
      {!employeeId ? (
        <Muted style={{ padding: 16 }}>
          Your login is not linked to an employee record, so payslips cannot be loaded.
        </Muted>
      ) : (
        <QueryList
          query={{ ...months, data: months.data ? visible : undefined, isRefetching: pulling, refetch: pull }}
          keyOf={(m) => m.month}
          empty={
            all.length ? 'No payslip is available for the selected month.' : 'No salary slips have been published yet.'
          }
          header={
            <View style={{ gap: 12 }}>
              <Muted>Salary slips published by HR after payroll payment.</Muted>
              {all.length ? (
                <Select label="Payslip month" value={selected} options={options} onChange={setSelected} />
              ) : null}
            </View>
          }
          renderItem={(m) => (
            <ItemCard
              title={m.label || m.month}
              lines={[m.net_pay != null ? `Net pay ${money(m.net_pay)}` : null]}
              onPress={() =>
                router.push({
                  pathname: '/payslips/[id]',
                  params: { id: m.month, label: m.label ?? '', net: String(m.net_pay ?? '') },
                })
              }
            />
          )}
        />
      )}
    </>
  );
}
