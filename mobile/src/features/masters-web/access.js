/**
 * Who may use a Master Data section and its buttons — the web's rules (MastersView `allowed` + canOpen("/org/masters")
 * + the Master Data screens of the role permission screen, components/common/useScreenGate.js).
 */
import { isAdminRole, roleOf, useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { can, canOpen, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { MASTER_DATA_TAB_BY_SCREEN, RBAC_MODULES, actionSlug, findScreen } from '@/web/features/auth/data/rbac';
import { itemOf } from './sections';

/** Full code of every Master Data screen, by screen key ("department" → "master-data.company-configuration.department"). */
const SCREEN_CODES = Object.fromEntries(
  (RBAC_MODULES.find((mod) => mod.key === 'master-data')?.submodules ?? []).flatMap((sub) =>
    sub.screens.map((sc) => [sc.key, `master-data.${sub.key}.${sc.key}`]),
  ),
);
export const masterScreen = (key) => SCREEN_CODES[key] ?? key;

/** One entry per (menu entry, screen): an entry is listed when the user may view any of its screens (web). */
const TAB_SCREENS = Object.entries(MASTER_DATA_TAB_BY_SCREEN).map(([screen, tab]) => ({
  tab,
  screen: masterScreen(screen),
}));

/** Screen whose actions gate a menu entry's buttons (null when the entry hosts several screens: "recmasters"). */
export const screenOfTab = (tab) => {
  const list = TAB_SCREENS.filter((t) => t.tab === tab);
  return list.length === 1 ? list[0].screen : null;
};

export function useMastersAccess() {
  const user = useCurrentUser();
  const { me, isOrgMode, canScreen } = useAccess();
  const role = roleOf(me);
  // Web: admins and the Branch Admin see every entry; everyone else only the entries whose screen they may view
  // (the old payroll.manage / statutory.configure / recruitment.manage checks then no longer apply).
  const restricted = !(isAdminRole(role) || role === 'BRANCH_ADMIN');
  const granted = new Set(TAB_SCREENS.filter((t) => canScreen(t.screen, 'View')).map((t) => t.tab));
  const open = !isOrgMode && (canOpen(user.role, '/org/masters') || granted.size > 0);
  const allowed = (item) =>
    open &&
    (!item.superOnly || user.role === 'SuperAdmin') &&
    (!restricted || granted.has(item.key)) &&
    (restricted || !item.perm || can(user.role, item.perm));
  /** May the user open this Master Data screen (code or key)? No screen = not a Master Data screen: always. */
  const screenOpen = (screen) => !screen || (open && (!restricted || canScreen(screen, 'View')));
  return { user, open, isOrgMode, allowed, restricted, screenOpen };
}

/**
 * Button gating (web useScreenGate): `gate.can('Create')`, and `gate.canPrint()` for a PDF button — the screen's
 * "Print" action when it lists one, otherwise "Export". With no screen every action stays allowed (as on the web).
 */
export function useScreenGate(screen) {
  const { canScreen } = useAccess();
  const ref = screen || null;
  const allows = (action) => !ref || canScreen(ref, action);
  const lists = (action) =>
    Boolean(findScreen(ref)?.actions?.some((candidate) => actionSlug(candidate) === actionSlug(action)));
  const canPrint = () => allows(lists('Print') ? 'Print' : 'Export');
  return {
    screen: ref,
    gated: Boolean(ref),
    can: allows,
    canPrint,
    /** Export formats the user may use: CSV = Export, PDF = Print (or Export when the screen has no Print). */
    formats: (list = ['csv', 'pdf']) => list.filter((f) => (f === 'pdf' ? canPrint() : allows('Export'))),
  };
}

/**
 * What the user may do on a master of the registry: a Master Data master follows its screen's actions (web
 * useScreenGate: Add = Create, Edit and the Active switch = Edit, Delete, Import = Bulk Upload, CSV = Export,
 * PDF = Print or Export); the others keep the module permission ("<module>.edit" / "<module>.delete").
 */
export function useMasterActions(m) {
  const { can } = useAccess();
  const gate = useScreenGate(m?.screen);
  if (!m || m.readOnly) return { create: false, edit: false, remove: false, upload: false, view: true, formats: () => [] };
  if (!m.screen) {
    const edit = can(`${m.module}.edit`);
    const remove = !!m.canDelete && can(`${m.module}.delete`);
    return { create: edit, edit, remove, upload: edit, view: true, formats: (list) => list };
  }
  return {
    create: gate.can('Create'),
    edit: gate.can('Edit'),
    remove: !!m.canDelete && gate.can('Delete'),
    // Read only where it is used (a screen without "Bulk Upload" in the catalog would log a catalog warning).
    get upload() {
      return gate.can('Bulk Upload');
    },
    // Web Department / Designation / Grade / Category gate View by the screen (`gateView`); the others always offer it.
    view: !m.gateView || gate.can('View'),
    formats: (list) => gate.formats(list),
  };
}

function NoAccess({ title }) {
  const { isOrgMode } = useAccess();
  return (
    <Page>
      <Header title={title} />
      <CompanyScopeNotice />
      {isOrgMode ? null : (
        <Card>
          <Muted>Your role does not have access to this master.</Muted>
        </Card>
      )}
    </Page>
  );
}

/**
 * Renders the screen only for people who see that section in the web menu. `section` = web menu key; `screen` (a
 * Master Data screen key or code) narrows an entry that hosts several screens to the one this page shows.
 */
export function MastersGate({ section, screen, title, children }) {
  const { allowed, screenOpen } = useMastersAccess();
  const item = itemOf(section);
  if (item && allowed(item) && screenOpen(screen ? masterScreen(screen) : null)) return children;
  return <NoAccess title={title} />;
}

/** The generic master screens: only for people who may view that master's screen (registry `screen`). */
export function MasterScreenGate({ screen, title, children }) {
  const { screenOpen } = useMastersAccess();
  if (screenOpen(screen)) return children;
  return <NoAccess title={title} />;
}
