/**
 * Who may open an organisation page that the web keeps as a tab (same rule as the web's route guard:
 * the role's menu, plus what the signed-in login is granted by GET /me — web auth/data/module-access.js).
 */
import { useAccess } from '@/lib/access';
import { canOpen, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { routeGrantedByScreens } from '@/web/features/auth/data/module-access';
import { RBAC_MODULES } from '@/web/features/auth/data/rbac';
import { SCREEN_ROUTES } from '@/web/features/auth/data/rbac-store';

/** Screens whose "own data" version is an employee-portal page (web SELF_SCREEN_ROUTES). */
const SELF_SERVICE = new Set([
  'org-dashboard',
  'employee-profile',
  'referrals',
  'employee-docs',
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

const matchesRoute = (path, route) => path === route || path.startsWith(`${route}/`);
const cleanPath = (path) => String(path ?? '').split(/[?#]/)[0];

/** Pages some screen of the role permission screen opens (web module-access CATALOG_ROUTES). */
const CATALOG_ROUTES = [
  ...new Set(
    RBAC_MODULES.flatMap((m) => [
      m.route,
      ...m.submodules.flatMap((s) => [s.route, ...s.screens.map((sc) => sc.route)]),
    ]).filter(Boolean),
  ),
];
/** True when access to the page follows screen grants only (web isCatalogRoute). */
export function isCatalogRoute(path) {
  const p = cleanPath(path);
  return CATALOG_ROUTES.some((route) => matchesRoute(p, route));
}

/** True when a screen the user's roles grant View on opens this page (web routeGrantedByScreens). */
export function grantedByScreens(me, path) {
  const assignedModules = me?.assigned_modules ?? me?.user?.assigned_modules ?? null;
  return routeGrantedByScreens(cleanPath(path), { assignedModules });
}

/** Pages outside the permission catalog: admin-portal logins get their permitted modules; others what their roles manage. */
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
      return Boolean(org) && !ownOnly && matchesRoute(path, org);
    });
  });
}

/**
 * `path` = the web page, `moduleKey` = the company module that gates it (omit for none).
 * → { user (web identity), allowed, needsCompany, moduleOn }
 *
 * Web rule (module-access.js): admins keep every page of an enabled module. For anyone else a page opens when a screen
 * granted with View points to it; a page covered by the permission catalog (Attendance, Leave, Finance, …) opens ONLY
 * that way — never just because of the module or the admin portal (redirect_portal "org").
 */
export function useOrgPage(path, moduleKey) {
  const { me, isAdmin, isOrgMode, hasModule } = useAccess();
  const user = useCurrentUser();
  const byScreens = !isAdmin && grantedByScreens(me, path);
  const moduleOn = !moduleKey || hasModule(moduleKey) || byScreens;
  let granted;
  if (isAdmin) granted = true;
  else if (byScreens) granted = true;
  else if (isCatalogRoute(path)) granted = false;
  else granted = canOpen(user.role, path) || grantedByLogin(me, path, moduleKey);
  const allowed = !isOrgMode && moduleOn && granted;
  return { user, allowed, needsCompany: isOrgMode, moduleOn };
}

/**
 * Older role list for the Work Orders tab. The web now gates Work Orders by View on
 * "attendance.daily.attendance-work-orders" (canScreen); kept only for screens not yet moved over.
 */
export const WORK_ORDER_ROLES = ['SuperAdmin', 'Admin', 'CEO', 'COO', 'CHRO', 'HR'];
