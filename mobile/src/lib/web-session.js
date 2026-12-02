/**
 * Tells the copied web logic (src/web) who is signed in, as the web does after login. Its sample screens then show
 * each person what the web would show them.
 */
import { useSession } from '@/store/session';
import { signInFromBackend, signOut } from '@/web/features/auth/data/auth-session';

let current = null;

function follow(state) {
  const me = state.me;
  const user = me?.user ?? me;
  if (state.status === 'signedIn' && user?.id && user?.email) {
    const key = `${user.id}|${user.role}`;
    if (key === current) return;
    current = key;
    signInFromBackend(
      { ...user, role: user.role ?? me.role, organization_id: user.organization_id ?? me.organization_id },
      { portal: me.redirect_portal },
    );
  } else if (state.status === 'signedOut' && current) {
    current = null;
    signOut();
  }
}

useSession.subscribe(follow);
follow(useSession.getState());
