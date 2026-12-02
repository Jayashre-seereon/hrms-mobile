import { useScreenAccess } from '@/lib/access';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useLoans } from '@/web/features/payroll/data/loans-data';
import { useScopedIds } from './access';

export const loanBadge = (s) =>
  s === 'Closed' || s === 'Disbursed' || s === 'Approved'
    ? 'primary'
    : s === 'Rejected' || s === 'Cancelled'
      ? 'danger'
      : 'warning';

/** The loan-requests screen of the role permission catalog (web LoansTab). */
export const LOAN_SCREEN = 'payroll.finance.loan-requests';

/**
 * The loans a screen shows and what the signed-in person may do (web payroll/components/LoansTab.jsx): each button
 * follows its own action on the loan-requests screen — Create (apply / submit), Approve, Reject, Process (disburse and
 * manual recovery, finance view only) and Export (sanction letter).
 */
export function useLoanRows(mode) {
  const me = useCurrentUser();
  const access = useScreenAccess(LOAN_SCREEN);
  useDirectory();
  const all = useLoans();
  // Finance view is tenant-scoped to the active company's employees (loans carry no orgId of their own).
  const scopedIds = useScopedIds();
  const rows = mode === 'employee' ? all.filter((l) => l.empId === me.id) : all.filter((l) => scopedIds.has(l.empId));
  return {
    me,
    rows,
    canCreate: access.can('Create'),
    canApprove: access.can('Approve'),
    canReject: access.can('Reject'),
    canProcess: access.can('Process'),
    canExport: access.can('Export'),
  };
}
