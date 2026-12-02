/**
 * The role permission catalog: module -> submodule -> screen, each screen with the actions it offers. It is the web's
 * RBAC_MODULES (hrms-frontenddev/src/features/auth/data/rbac.js, synced into src/web), never a second copy, and it is
 * sent as screen_catalog when a role is saved so the backend registers screens it has not seen yet.
 * The helpers below hold the rules of the web role wizard (RolesNewView).
 */
import {
  DEFAULT_SCREEN_ACTIONS,
  PERMISSION_ACTIONS,
  RBAC_MODULES,
  actionSlug,
  actionsForScreen,
  screenId,
} from '@/web/features/auth/data/rbac';

export { DEFAULT_SCREEN_ACTIONS, PERMISSION_ACTIONS, RBAC_MODULES, actionSlug, actionsForScreen, screenId };

/**
 * Several cards share one module key ("payroll": Payroll + Claims, "workplace": Projects + Tasks) because the key is
 * part of the saved screen_code, so cards are told apart by this id (web moduleUid).
 */
export const moduleUid = (m) => `${m.key}::${m.name}`;
export const moduleScreenIds = (m) =>
  m.submodules.flatMap((s) => s.screens.map((sc) => screenId(m.key, s.key, sc.key)));

const INFO = {};
RBAC_MODULES.forEach((m) =>
  m.submodules.forEach((s) =>
    s.screens.forEach((sc) => {
      INFO[screenId(m.key, s.key, sc.key)] = {
        module: m.name,
        sub: s.name,
        name: sc.name,
        actions: actionsForScreen(sc),
      };
    }),
  ),
);
/** Catalog entry of a screen id ({ module, sub, name, actions }), or null when the catalog does not have it. */
export const screenInfo = (id) => INFO[id] ?? null;
/** The actions a screen offers (web SCREEN_ACTIONS[id] ?? DEFAULT_SCREEN_ACTIONS). */
export const screenActions = (id) => INFO[id]?.actions ?? DEFAULT_SCREEN_ACTIONS;

/** [{ key, name, screens: [{ id, name, sub, actions }] }]: the tree flattened to one screen list per module card. */
export const MODULE_SCREENS = RBAC_MODULES.map((m) => ({
  key: moduleUid(m),
  name: m.name,
  screens: m.submodules.flatMap((s) =>
    s.screens.map((sc) => ({
      id: screenId(m.key, s.key, sc.key),
      name: sc.name,
      sub: s.name,
      actions: actionsForScreen(sc),
    })),
  ),
}));

const ORDER = new Map(PERMISSION_ACTIONS.map((a, i) => [a, i]));
const byCatalogOrder = (a, b) => (ORDER.get(a) ?? 999) - (ORDER.get(b) ?? 999);

/** Every action granted on a screen, whatever it is called: catalog order first, then the others. */
export function grantedActions(p) {
  if (!p || typeof p !== 'object') return [];
  return Object.keys(p)
    .filter((a) => p[a] === true)
    .sort(byCatalogOrder);
}
export const hasAccess = (p) => grantedActions(p).length > 0;

/**
 * Actions shown for a screen: the ones the catalog offers, plus any the role already holds there that the catalog
 * does not list (so editing a role never hides or drops them).
 */
export function offeredActions(id, held) {
  const own = screenActions(id);
  const extra = grantedActions(held).filter((a) => !own.includes(a));
  return [...own, ...extra];
}

/**
 * Web setPerm rule: any granted action also grants View (access to the screen); turning View off turns every action
 * off. Returns null when nothing is left, so the screen is dropped from the role.
 */
export function withAction(current, action, on) {
  if (action === 'View' && !on) return null;
  const next = { ...(current ?? {}), [action]: on };
  if (on) next.View = true;
  return hasAccess(next) ? next : null;
}

/**
 * Presets of the web wizard over a screen's actions: "view" = View only, "rw" = View + Create + Edit,
 * "full" = every action. Returns null for "clear".
 */
export function presetFor(actions, kind) {
  if (kind === 'clear') return null;
  return Object.fromEntries(
    actions.map((a) => [a, kind === 'full' ? true : kind === 'rw' ? ['View', 'Create', 'Edit'].includes(a) : a === 'View']),
  );
}

/**
 * The `permissions` the web sends: for every screen with any granted action, each action the screen offers as
 * true / false, with View on. Unlike the web it also keeps actions the catalog does not list for the screen (and
 * screens the catalog does not have at all), so saving a role never wipes grants made elsewhere.
 */
export function normalizePermissions(perms, saved = {}) {
  const out = {};
  Object.entries(perms ?? {}).forEach(([id, p]) => {
    if (!hasAccess(p)) return;
    const actions = [...new Set([...offeredActions(id, saved[id]), ...grantedActions(p)])];
    out[id] = Object.fromEntries(actions.map((a) => [a, a === 'View' ? true : p[a] === true]));
  });
  return out;
}
