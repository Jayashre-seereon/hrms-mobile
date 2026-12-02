import { usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useAccess } from '@/lib/access';
import { isOrgModePath } from '@/lib/org-mode';

/** The address of a screen, from its route name: "(tabs)" / "index" → "/", "admin/roles/index" → "/admin/roles". */
const pathOf = (name) => `/${name}`.replace(/\/\(tabs\)/, '').replace(/\/index$/, '') || '/';

/** Draws a screen only when it may be open: a company screen without a company loads nothing from the server. */
export function OrgModeGate({ route, children }) {
  const { isOrgMode } = useAccess();
  return isOrgMode && !isOrgModePath(pathOf(route.name)) ? null : children;
}

/** Web route guard: a Super Admin without a company goes from a company screen to the organisation dashboard. */
export function useOrgModeRedirect() {
  const router = useRouter();
  const path = usePathname();
  const { isOrgMode } = useAccess();
  const blocked = isOrgMode && !isOrgModePath(path);
  useEffect(() => {
    if (!blocked) return;
    if (router.canDismiss()) router.dismissAll();
    router.navigate('/');
  }, [blocked, router]);
}
