import { grantedByScreens, isCatalogRoute } from '@/features/ops/access';
import { useAccess } from '@/lib/access';
import { canOpenPath, useCurrentUser } from '@/web/features/auth/data/auth-session';

/**
 * The web shells' route guard (OrgShell / EmployeeShell): the company module is on and the role may open the screen.
 * Returns { ok, reason } with reason "module" | "permission" | "role".
 *
 * Web module-access.js: an organisation page opens for a non-admin when a screen granted with View points to it
 * (e.g. Payslips → /org/finance, Claims & Insurance → /org/claims); pages covered by the permission catalog no longer
 * open just because of the module, a module permission or the admin portal. Admins keep everything.
 */
export function useWebAccess(path, moduleKey) {
  const me = useCurrentUser();
  const { me: session, isAdmin, hasModule } = useAccess();
  const org = path.startsWith('/org');
  if (org && !isAdmin) {
    if (grantedByScreens(session, path)) return { ok: true };
    if (isCatalogRoute(path)) return { ok: false, reason: hasModule(moduleKey) ? 'role' : 'module' };
  }
  if (!hasModule(moduleKey)) return { ok: false, reason: 'module' };
  const permissions = session?.permissions ?? session?.user?.permissions ?? [];
  const granted = permissions.some((p) => p === '*' || String(p).startsWith(`${moduleKey}.`));
  // Web module-access.js: admin-portal logins and roles holding a permission of the module also open its org screens.
  const extended = org && (granted || session?.redirect_portal === 'org');
  if (!isAdmin && !canOpenPath(me.role, path) && !extended) return { ok: false, reason: 'role' };
  // Web sidebar: organisation payroll screens need a payroll.* permission unless the login is an admin.
  if (org && moduleKey === 'payroll' && !isAdmin && !granted) return { ok: false, reason: 'permission' };
  return { ok: true };
}
