/**
 * Stands in for the web's session store: the copied web logic only asks who is signed in, which the mobile session
 * already knows. Signing in and out stays in src/store/session.js.
 */
import { useSession } from '@/store/session';

const NONE = Object.freeze([]);

function view(state) {
  const me = state.me;
  const user = me?.user ?? me;
  return {
    userId: user?.id ?? null,
    role: user?.role ?? me?.role ?? null,
    roles: me?.roles ?? NONE,
    permissions: me?.permissions ?? NONE,
    isAuthenticated: state.status === 'signedIn',
    // Access fields the web's module rules read.
    permittedModules: me?.permitted_modules ?? NONE,
    accessLoaded: Array.isArray(me?.permitted_modules),
    assignedModules: me?.assigned_modules ?? null,
    redirectPortal: me?.redirect_portal ?? null,
    branchScope: me?.branch_scope ?? 'ALL',
    scopeCompanyId: state.scopeCompanyId ?? '',
  };
}

/** One object per session state, so selectors return the same references until something changes. */
let last = null;
let lastView = null;
const current = (state) => {
  if (state !== last) {
    last = state;
    lastView = view(state);
  }
  return lastView;
};

export function useSessionStore(selector = (s) => s) {
  return useSession((state) => selector(current(state)));
}
useSessionStore.getState = () => current(useSession.getState());
useSessionStore.setState = () => {};
