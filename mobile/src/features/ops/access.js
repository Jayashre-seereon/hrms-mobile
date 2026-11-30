/**
 * Who may open an organisation page that the web keeps as a tab (same rule as the web's route guard:
 * the role's menu, plus what the signed-in login is granted by GET /me — web auth/data/module-access.js).
 */
import { useAccess } from '@/lib/access';
import { canOpen, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { SCREEN_ROUTES } from '@/web/features/auth/data/rbac-store';

/** Screens whose "own data" version is an employee-portal page (web SELF_SCREEN_ROUTES). */
const SELF_SERVICE = new Set([
  'org-dashboard',
  'employee-profile',
  'referrals',
  'employee-docs',
  'attendance-log',
  'regularization',
  'leave-requests',
  'leave-balance',
  'holiday-calendar',
  'timesheet-log',
  'payslips',
  'loan-requests',
  'reimbursements',
  'complaints',
  'support-tickets',
  'announcements',
  'policies',
]);

/** Admin-portal logins get their permitted modules; anyone else the organisation screens their roles manage. */
function grantedByLogin(me, path, moduleKey) {
  const modules = me?.permitted_modules ?? me?.user?.permitted_modules ?? [];
  const permitted = modules.map((m) => (typeof m === 'string' ? m : (m?.key ?? m?.module_key)));
  if (moduleKey && !permitted.includes(moduleKey)) return false;
  if (moduleKey && me?.redirect_portal === 'org') return true;
  return (me?.assigned_modules ?? []).some((mod) => {
    const screens = (mod.submodules ?? []).flatMap((s) => s.screens ?? []);
    const manages = screens.some((s) => !s.self_service);
    return screens.some((s) => {
      const org = SCREEN_ROUTES[s.key];
      const ownOnly = !manages && s.self_service && SELF_SERVICE.has(s.key);
      return Boolean(org) && !ownOnly && (path === org || path.startsWith(`${org}/`));
    });
  });
}

/**
 * `path` = the web page, `moduleKey` = the company module that gates it (omit for none).
 * → { user (web identity), allowed, needsCompany, moduleOn }
 */
export function useOrgPage(path, moduleKey) {
  const { me, isOrgMode, hasModule } = useAccess();
  const user = useCurrentUser();
  const moduleOn = !moduleKey || hasModule(moduleKey);
  const allowed = !isOrgMode && moduleOn && (canOpen(user.role, path) || grantedByLogin(me, path, moduleKey));
  return { user, allowed, needsCompany: isOrgMode, moduleOn };
}

/** Roles that see the Work Orders tab (web AttendanceView `canConfigure`: work orders carry billing / PO data). */
export const WORK_ORDER_ROLES = ['SuperAdmin', 'Admin', 'CEO', 'COO', 'CHRO', 'HR'];
