import { useScreenAccess } from '@/lib/access';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useLoans } from '@/web/features/payroll/data/loans-data';

export const loanBadge = (s) =>
  s === 'Closed' || s === 'Disbursed' || s === 'Approved'
    ? 'primary'
    : s === 'Rejected' || s === 'Cancelled'
      ? 'danger'
      : 'warning';

/** The loan-requests screen of the role permission catalog (web LoansTab). */
export const LOAN_SCREEN = 'payroll.finance.loan-requests';

/**
 * The signed-in person's loans and what they may do (web payroll/components/LoansTab.jsx, employee mode): each button
 * follows its own action on the loan-requests screen — Create (apply / submit), Process (manual recovery) and Export
 * (sanction letter).
 */
export function useLoanRows() {
  const me = useCurrentUser();
  const access = useScreenAccess(LOAN_SCREEN);
  const rows = useLoans().filter((l) => l.empId === me.id);
  return {
    me,
    rows,
    canCreate: access.can('Create'),
    canProcess: access.can('Process'),
    canExport: access.can('Export'),
  };
}
