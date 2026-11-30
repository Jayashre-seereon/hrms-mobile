import { can, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useSessionStore } from '@/web/features/auth/data/session-store';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { canDecideTour, useTours } from '@/web/features/travel/data/tour-data';

const NO_ROLES = [];

/** Who sees what on the organisation tours screens (web ToursView + TourWorkspace). */
export function useTourAccess() {
  const me = useCurrentUser();
  const sessionRoles = useSessionStore((state) => (state.userId === me.id ? state.roles : NO_ROLES));
  const inScope = useScopeMatch();
  const allTours = useTours();
  // Roles without `tour.viewAll` (Managers) only see their own tours and the ones routed to them.
  const viewAll = can(me.role, 'tour.viewAll');
  const tours = allTours.filter(
    (t) =>
      inScope(t.orgId, t.employeeId) &&
      (viewAll || t.employeeId === me.id || t.chain.some((s) => s.approverId === me.id) || canDecideTour(t, me)),
  );
  const roleNames = [me.role, ...(me.roles ?? []), ...(sessionRoles ?? [])].map((role) =>
    String(typeof role === 'string' ? role : (role?.name ?? '')).toLowerCase(),
  );
  const joined = roleNames.join(' ');
  const audience = /cfo|finance|accountant|payroll admin/.test(joined)
    ? 'finance'
    : /hr|human resource|chro/.test(joined)
      ? 'hr'
      : 'admin';
  const isAdminRole = roleNames.some((role) => /admin|superadmin/.test(role));
  const isFinanceRole = roleNames.some((role) => /finance|cfo|accountant|payroll admin/.test(role));
  return {
    me,
    tours,
    audience,
    canManage: roleNames.some((role) => /\bhr\b|hr manager|chro|admin|superadmin|finance|cfo|ceo|coo/.test(role)),
    canCreateTour: roleNames.some((role) => /\bhr\b|chro|admin|superadmin/.test(role)),
    canSettle: isAdminRole || isFinanceRole,
  };
}
