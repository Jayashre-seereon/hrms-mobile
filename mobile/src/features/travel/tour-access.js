import { useScreenAccess } from '@/lib/access';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useSessionStore } from '@/web/features/auth/data/session-store';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { canDecideTour, useTours } from '@/web/features/travel/data/tour-data';

const NO_ROLES = [];

/** The Tours & Travel screen of the role permission catalog (web TourWorkspace). */
export const TOURS_SCREEN = 'tours.tours.all-tours';

/**
 * Who sees what on the organisation tours screens (web ToursView + TourWorkspace). The desk (`audience`) still follows
 * the role name like ToursView; every action follows its own grant on the all-tours screen: View (every tour in scope),
 * Create, Approve, Reject, Dispatch ("Send to employee"), Settle, Close and Export (audit and Tours PDF).
 */
export function useTourAccess() {
  const me = useCurrentUser();
  const tourAccess = useScreenAccess(TOURS_SCREEN);
  const sessionRoles = useSessionStore((state) => (state.userId === me.id ? state.roles : NO_ROLES));
  const inScope = useScopeMatch();
  const allTours = useTours();
  // Without View on the screen a person only sees their own tours and the ones routed to them.
  const viewAll = tourAccess.can('View');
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
  return {
    me,
    tours,
    audience,
    canCreateTour: tourAccess.can('Create'),
    canApproveTour: tourAccess.can('Approve'),
    canRejectTour: tourAccess.can('Reject'),
    canDispatchTour: tourAccess.can('Dispatch'),
    canSettle: tourAccess.can('Settle'),
    canCloseTour: tourAccess.can('Close'),
    canExportTours: tourAccess.can('Export'),
  };
}
