import { create } from 'zustand';
import { getMe, login } from '@/api/auth';
import { setApiHandlers } from '@/lib/api';
import { EMPLOYEE_ONLY_MESSAGE, hasEmployeeProfile } from '@/lib/employee-only';
import { readJSON, writeJSON } from '@/lib/persist';
import { queryClient } from '@/lib/queryClient';
import { API_URL } from '@/lib/config';
import { tokens } from '@/lib/tokens';
/** The signed-in role, saved so the menu still knows it when the app starts offline (old key name kept). */
const ROLE_KEY = 'hrms.scope.company.v1';
const roleFrom = (x) => String(x?.role ?? x?.user?.role ?? '').toUpperCase();
/** A full GET /me answer of an account with no employee record (admin-only, Master Admin): not for this app. */
const notForThisApp = (me) => !!me?.id && !hasEmployeeProfile(me);
export const useSession = create((set, get) => ({
  status: 'loading',
  me: null,
  mustChangePassword: false,
  /** Shown once on the sign-in screen (e.g. why a saved session was closed). */
  notice: '',
  /** On app start: load saved tokens and check them with GET /me. */
  async bootstrap() {
    const [{ access, refresh }, saved] = await Promise.all([tokens.load(), readJSON(ROLE_KEY)]);
    if (!access && !refresh) {
      set({ status: 'signedOut' });
      return;
    }
    try {
      const me = await getMe();
      if (notForThisApp(me)) {
        // A session saved by an older build (an admin account): close it and say why on the sign-in screen.
        await get().signOut();
        set({ notice: EMPLOYEE_ONLY_MESSAGE });
        return;
      }
      await writeJSON(ROLE_KEY, { role: roleFrom(me) || saved?.role || '' });
      set({ status: 'signedIn', me, mustChangePassword: Boolean(me?.must_change_password) });
    } catch (e) {
      // 403 "password change required" keeps the session; anything else (expired, offline) → sign in again.
      if (get().mustChangePassword) set({ status: 'signedIn' });
      else if (!e?.response)
        // offline: keep the session, screens show their own errors (the saved role still builds the menu)
        set({ status: 'signedIn', me: saved?.role ? { role: saved.role } : null });
      else {
        await tokens.clear();
        set({ status: 'signedOut', me: null });
      }
    }
  },
  async signIn(identifier, password) {
    const data = await login(identifier, password);
    await tokens.set(data);
    const mustChange = Boolean(data.must_change_password ?? data.user?.must_change_password);
    let me = { ...data };
    let checked = false;
    try {
      me = await getMe();
      checked = true;
    } catch {
      // keep the login response as identity (it may lack employee_id, so it is not judged here; app start checks again)
    }
    if (checked && notForThisApp(me)) {
      // Revoke the new session at once; the sign-in screen shows the message.
      await get().signOut();
      throw new Error(EMPLOYEE_ONLY_MESSAGE);
    }
    await writeJSON(ROLE_KEY, { role: roleFrom(me) || roleFrom(data) });
    set({ status: 'signedIn', me, mustChangePassword: mustChange || Boolean(me?.must_change_password) });
  },
  /** Like the web: tell the backend to revoke this device's session (fire and forget), then drop everything locally. */
  async signOut() {
    const access = tokens.getAccess();
    if (access) {
      // Plain fetch (not the api client) so a 401 here never triggers the refresh/sign-out interceptor again.
      fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}` },
        keepalive: true,
      }).catch(() => {});
    }
    await tokens.clear();
    await writeJSON(ROLE_KEY, null);
    queryClient.clear();
    set({ status: 'signedOut', me: null, notice: '', mustChangePassword: false });
  },
  clearNotice() {
    set({ notice: '' });
  },
  async refreshMe() {
    const me = await getMe();
    if (get().status === 'signedOut') return; // signed out while the answer was on its way
    if (notForThisApp(me)) {
      // e.g. an admin-only account that had to change its password first: /me is only complete now.
      await get().signOut();
      set({ notice: EMPLOYEE_ONLY_MESSAGE });
      return;
    }
    set({ me });
  },
  /** After a password change the backend may issue new tokens (other devices are signed out). */
  async passwordChanged(t) {
    if (t) await tokens.set(t);
    set({ mustChangePassword: false });
    try {
      await get().refreshMe();
    } catch {
      // not critical
    }
  },
}));
let accessRefresh = null;
let accessReadAt = 0;
/** Web refreshAccess: GET /me again, one at a time. */
function refreshAccess() {
  if (accessRefresh || useSession.getState().status !== 'signedIn') return;
  accessReadAt = Date.now();
  accessRefresh = useSession
    .getState()
    .refreshMe()
    .catch(() => {})
    .finally(() => {
      accessRefresh = null;
    });
}
/**
 * Roles or company modules may have been changed since sign-in, and the app can stay open for days. The web reads
 * GET /me whenever its sidebar loads; here it is read when a menu opens or the app comes back, at most every 15 s.
 */
export function keepAccessFresh() {
  if (Date.now() - accessReadAt > 15_000) refreshAccess();
}
setApiHandlers({
  onSignedOut: () => {
    useSession.getState().signOut();
  },
  onPasswordChangeRequired: () => useSession.setState({ mustChangePassword: true }),
  // Web refreshAccess: after a token refresh or a "permission denied", GET /me again (one at a time).
  onAccessChanged: refreshAccess,
});
/** Flattens the different /me shapes (top level, .user, .employee) into one profile object. */
export function profileOf(me) {
  if (!me) return {};
  return { ...(me.user ?? {}), ...(me.employee ?? {}), ...me };
}
export function displayName(me) {
  const p = profileOf(me);
  return p.full_name || p.name || [p.first_name, p.last_name].filter(Boolean).join(' ') || p.email || 'there';
}
