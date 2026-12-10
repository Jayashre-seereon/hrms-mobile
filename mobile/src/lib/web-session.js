/**
 * Tells the copied web logic (src/web) who is signed in, as the web does after login. Its menu and access rules then
 * show each person what the web would show them.
 */
import { useSession } from '@/store/session';
import { ROLE_EMP_NAV, signInFromBackend, signOut } from '@/web/features/auth/data/auth-session';

/** Backend role codes the web maps itself (auth-session signInFromBackend: SuperAdmin, Admin, BranchAdmin, Employee). */
const BACKEND_ROLES = ['SUPER_ADMIN', 'COMPANY_ADMIN', 'BRANCH_ADMIN', 'EMPLOYEE'];
const known = (table, role) => Object.prototype.hasOwnProperty.call(table, role);
/**
 * Unknown roles are treated as Employee (user decision, 2026-12-08). The web passes any other user.role straight
 * through (e.g. a free-text role saved on the employee), and such a role opens almost no screen there. Here it gets
 * the Employee screens instead. That also covers a known role without employee-portal pages ("Accountant"). The
 * backend still checks every request.
 */
export function webRoleFor(role) {
  const r = String(role ?? '').trim();
  // lib/access isAdminRole counts ADMIN as COMPANY_ADMIN (web module-access too); the web's role map does not know it.
  if (r.toUpperCase() === 'ADMIN') return 'COMPANY_ADMIN';
  if (BACKEND_ROLES.includes(r) || known(ROLE_EMP_NAV, r)) return r;
  return 'EMPLOYEE';
}

let current = null;

function follow(state) {
  const me = state.me;
  const user = me?.user ?? me;
  if (state.status === 'signedIn' && user?.id && user?.email) {
    const key = `${user.id}|${user.role}`;
    if (key === current) return;
    current = key;
    signInFromBackend(
      {
        ...user,
        role: webRoleFor(user.role ?? me.role),
        organization_id: user.organization_id ?? me.organization_id,
      },
      { portal: me.redirect_portal },
    );
  } else if (state.status === 'signedOut' && current) {
    current = null;
    signOut();
  }
}

useSession.subscribe(follow);
follow(useSession.getState());
