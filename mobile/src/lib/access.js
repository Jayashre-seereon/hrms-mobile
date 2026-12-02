import { useSession } from '@/store/session';
import {
  canDo as webCanDo,
  canScreen as webCanScreen,
  useScreenAccess as webScreenAccess,
  useVisibleTabs as webVisibleTabs,
} from '@/web/features/auth/data/module-access';
/**
 * Role / permission checks — same rules as the web app (src/features/auth/data/module-access.js):
 * admins hold everything in their scope; others need the action on the screen (button-wise permissions, below) or
 * "<module>.<action>" in /me.permissions. The backend still enforces everything; this only hides what the user cannot use.
 */
export function roleOf(me) {
  return String(me?.role ?? me?.user?.role ?? '').trim().toUpperCase();
}
export function isAdminRole(role) {
  return ['SUPER_ADMIN', 'SUPERADMIN', 'COMPANY_ADMIN', 'ADMIN'].includes(String(role ?? '').trim().toUpperCase());
}
export function isSuperAdmin(me) {
  return ['SUPER_ADMIN', 'SUPERADMIN'].includes(roleOf(me));
}
/** Platform Master Admin: only the module catalogue (app/master-admin), never the HR screens. */
export function isMasterAdmin(me) {
  return ['MASTER_ADMIN', 'MASTERADMIN'].includes(roleOf(me));
}
export function permissionsOf(me) {
  const list = me?.permissions ?? me?.user?.permissions;
  return Array.isArray(list) ? list : [];
}
/** The session fields the web's permission rules read. */
const webState = (me) => ({
  isAuthenticated: true,
  role: roleOf(me),
  roles: Array.isArray(me?.roles) ? me.roles : [],
  permissions: me?.permissions ?? me?.user?.permissions ?? [],
  assignedModules: me?.assigned_modules ?? me?.user?.assigned_modules ?? null,
});
/**
 * `can('employee.edit')`: an exact permission, or (web canDo) the same action granted on any screen of that module in
 * the role permission screen (the backend now sends "<screen_code>.<action>").
 */
export function canDo(me, permission) {
  if (isAdminRole(roleOf(me))) return true;
  const list = permissionsOf(me);
  return list.includes('*') || list.includes(permission) || webCanDo(permission, webState(me));
}
/**
 * Button-wise permission (web hasScreenAction): may the user do `action` ("Create", "Export", "Approve", "Bulk Upload"…)
 * on a screen of the role permission screen? `screen` is a full screen code ("employee.employee-management.all-employees")
 * or a bare key ("all-employees"); the catalog is src/web/features/auth/data/rbac.js (RBAC_MODULES). Admins pass.
 */
export function canScreen(me, screen, action = 'View') {
  if (isAdminRole(roleOf(me))) return true;
  if (permissionsOf(me).includes('*')) return true;
  return webCanScreen(screen, action, webState(me));
}
/** `const access = useScreenAccess('payslips'); access.can('Export')` — same as the web hook. */
export function useScreenAccess(screen) {
  return webScreenAccess(screen);
}
/**
 * Tabs a page may show, each named by the screen that controls it (web useVisibleTabs):
 * `const tabs = useVisibleTabs([{ value: 'log', screen: 'attendance-log' }]); tabs.has('log')`.
 */
export function useVisibleTabs(tabs) {
  return webVisibleTabs(tabs);
}
const moduleKeys = (me) => {
  const mods = me?.permitted_modules ?? me?.user?.permitted_modules;
  return Array.isArray(mods)
    ? mods.map((m) => String(typeof m === 'string' ? m : (m?.key ?? m?.module_key ?? '')).toLowerCase())
    : null;
};
/**
 * True when the user may use this module ("leave", "employee", "payroll", "helpdesk", ...) — same rule as the web
 * sidebar (module-access.js): the key must be in /me.permitted_modules. For a Company Admin that list is exactly the
 * modules enabled for the company, so a switched-off module (e.g. helpdesk → grievances) is hidden instead of
 * answering 403 "Module not enabled for this company". A Super Admin is not bound to one company: the backend
 * module guard always lets them through. Pass several keys for "any of".
 */
/** Web DEFAULT_ADMIN_MODULES: every admin portal gets these even when the company has not enabled them. */
const DEFAULT_ADMIN_MODULES = ['recruitment'];
export function hasModule(me, ...modules) {
  const wanted = modules.flat().map((m) => String(m).toLowerCase());
  if (isSuperAdmin(me)) return true;
  if (isAdminRole(roleOf(me)) && wanted.some((m) => DEFAULT_ADMIN_MODULES.includes(m))) return true;
  const keys = moduleKeys(me);
  if (keys && wanted.some((m) => keys.includes(m))) return true;
  if (isAdminRole(roleOf(me))) return keys === null; // older /me without the list: show, the server still decides
  return permissionsOf(me).some((p) => p === '*' || wanted.some((m) => p.startsWith(`${m}.`)));
}
/** Employees see the self-service area; admins / HR also get the admin area. */
export function isOrgUser(me) {
  const role = roleOf(me);
  return role !== '' && role !== 'EMPLOYEE' ? true : me?.redirect_portal === 'org';
}
export function useAccess() {
  const me = useSession((s) => s.me);
  const companyId = useSession((s) => s.scopeCompanyId);
  const superAdmin = isSuperAdmin(me);
  // Web isOrgMode: a Super Admin with no company picked works at organisation level only — every company screen
  // would answer 400 "Select a company", so no company module counts as available until one is picked.
  const orgMode = superAdmin && !companyId;
  return {
    me,
    role: roleOf(me),
    isAdmin: isAdminRole(roleOf(me)),
    isSuperAdmin: superAdmin,
    isOrgMode: orgMode,
    isOrgUser: isOrgUser(me),
    can: (permission) => canDo(me, permission),
    /** Button-wise permission: `canScreen('all-employees', 'Export')`. */
    canScreen: (screen, action) => canScreen(me, screen, action),
    hasModule: (...modules) => (orgMode ? false : hasModule(me, ...modules)),
  };
}
/** Super Admin company scope (web: CompanySwitcher). `needsCompany` = Super Admin with no company picked. */
export function useScope() {
  const me = useSession((s) => s.me);
  const companyId = useSession((s) => s.scopeCompanyId);
  const companyName = useSession((s) => s.scopeCompanyName);
  const superAdmin = isSuperAdmin(me);
  return {
    isSuperAdmin: superAdmin,
    companyId,
    companyName,
    needsCompany: superAdmin && !companyId,
  };
}
