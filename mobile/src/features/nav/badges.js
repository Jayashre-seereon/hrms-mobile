import { useQuery } from '@tanstack/react-query';
import { listPayrollRuns } from '@/api/admin/payroll';
import { listLeaveApprovals } from '@/api/leave';
import { useAccess } from '@/lib/access';

/**
 * The counts the web sidebar puts next to "Leave & Comp-off" and "Payroll": what is waiting for a decision, read from
 * the server. Loaded only while the menu is open; a screen the person cannot read simply gets no count.
 */
export function useMenuBadges(open) {
  const { isOrgUser, isOrgMode, hasModule } = useAccess();
  const on = open && isOrgUser && !isOrgMode;
  const common = { staleTime: 60000, retry: false };
  const leave = useQuery({
    ...common,
    queryKey: ['admin', 'menu-badge', 'leave'],
    queryFn: () => listLeaveApprovals({ status: 'Pending' }),
    enabled: on && hasModule('leave'),
  });
  const runs = useQuery({
    ...common,
    queryKey: ['admin', 'menu-badge', 'payroll'],
    queryFn: () => listPayrollRuns({ limit: 50 }),
    enabled: on && hasModule('payroll'),
  });
  return {
    '/leave/approvals': leave.data?.filter((r) => r.status === 'Pending').length,
    '/admin/payroll-runs': runs.data?.filter((r) => r.status === 'Pending Approval').length,
  };
}
