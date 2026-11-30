import { can, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useLoans } from '@/web/features/payroll/data/loans-data';
import { useScopedIds } from './access';

export const loanBadge = (s) =>
  s === 'Closed' || s === 'Disbursed' || s === 'Approved'
    ? 'primary'
    : s === 'Rejected' || s === 'Cancelled'
      ? 'danger'
      : 'warning';

/** The loans a screen shows and what the signed-in person may do (web payroll/components/LoansTab.jsx). */
export function useLoanRows(mode) {
  const me = useCurrentUser();
  useDirectory();
  const all = useLoans();
  // Finance view is tenant-scoped to the active company's employees (loans carry no orgId of their own).
  const scopedIds = useScopedIds();
  const rows =
    mode === 'employee' ? all.filter((l) => l.empId === me.id) : all.filter((l) => scopedIds.has(l.empId));
  const canApprove =
    mode === 'finance' &&
    (can(me.role, 'payroll.approve') ||
      me.role === 'HR' ||
      me.role === 'CHRO' ||
      me.role === 'CFO' ||
      me.role === 'Admin');
  return { me, rows, canApprove };
}
