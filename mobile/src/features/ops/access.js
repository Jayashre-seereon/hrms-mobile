/**
 * Screen grants for organisation pages (same rule as the web's route guard, web auth/data/module-access.js):
 * which pages follow screen grants only, and whether the signed-in person's roles grant one.
 */
import { routeGrantedByScreens } from '@/web/features/auth/data/module-access';
import { RBAC_MODULES } from '@/web/features/auth/data/rbac';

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
