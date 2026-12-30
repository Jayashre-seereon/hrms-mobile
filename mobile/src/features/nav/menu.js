import { hrefForWeb } from '@/features/nav/web-links';
import { canScreen, hasModule, isAdminRole, permissionsOf, roleOf, useAccess } from '@/lib/access';
import { canOpen, useCurrentUser } from '@/web/features/auth/data/auth-session';
// Importing this also registers the web's rule that opens screens from a person's roles and modules.
import {
  assignedScreens,
  grantedModules,
  moduleOfRoute,
  routeGrantedByScreens,
} from '@/web/features/auth/data/module-access';

const item = (icon, label, href, show = true) => ({ icon, label, href, show });
/**
 * A collapsible menu entry with pages inside (web EmpSidebar group: closed until one of its pages is open). `href` is
 * only its key: it is not a screen, so menus open its `children`.
 */
const folder = (key, icon, label, children) => ({ id: `group:${key}`, href: `group:${key}`, icon, label, children });
/** True for a menu entry that is a real screen (not a collapsible group). */
export const isScreenItem = (i) => !i.children?.length;

/** Web DEFAULT_ADMIN_MODULES: every admin portal gets these even when the company has not enabled them. */
const DEFAULT_ADMIN_MODULES = ['recruitment'];
/** Web moduleGrantedByRole: the person's roles grant a screen (with View) or a permission in this module. */
const moduleGrantedByRole = (key, assigned, permissions) =>
  (Array.isArray(assigned) ? assigned : []).some(
    (m) => m?.key === key && (m.submodules ?? []).some((s) => (s.screens ?? []).some((sc) => sc.view)),
  ) || permissions.some((p) => String(p).startsWith(`${key}.`));

/** Web OWN_DATA_ROUTES: an employee's own movements and warnings are open whatever modules their roles list. */
const OWN_DATA_PAGES = ['/emp/movements', '/emp/warnings'];

/**
 * Web useModuleAccess: a screen of a module the company has not enabled is left out. Admins skip the module check
 * (as on the web); other people also get any page a screen granted with View opens.
 */
function moduleOn(me, webPath) {
  if (OWN_DATA_PAGES.includes(webPath)) return true;
  const modules = me?.permitted_modules ?? me?.user?.permitted_modules;
  if (!Array.isArray(modules)) return true; // an older /me without the list: the server decides
  const admin = isAdminRole(roleOf(me));
  const assigned = me?.assigned_modules ?? me?.user?.assigned_modules;
  if (!admin && routeGrantedByScreens(webPath, { assignedModules: assigned })) return true;
  const key = moduleOfRoute(webPath);
  if (!key) return true;
  const keys = modules.map((m) => (typeof m === 'string' ? m : (m?.key ?? m?.module_key)));
  if (admin) keys.push(...DEFAULT_ADMIN_MODULES);
  if (!keys.includes(key) && !admin && !moduleGrantedByRole(key, assigned, permissionsOf(me))) return false;
  // Organisation payroll screens also need a payroll permission, unless the person is an admin.
  if (key === 'payroll' && webPath.startsWith('/org/') && !admin)
    return permissionsOf(me).some((p) => p === '*' || String(p).startsWith('payroll.'));
  return true;
}

/** Icon of an assigned module, by Permission Matrix module key (web EmpSidebar ASSIGNED_ICONS). */
const ASSIGNED_ICONS = {
  overview: 'grid-outline',
  'master-data': 'business-outline',
  employee: 'person-circle-outline',
  attendance: 'time-outline',
  leave: 'airplane-outline',
  timesheet: 'timer-outline',
  payroll: 'wallet-outline',
  recruitment: 'person-add-outline',
  performance: 'locate-outline',
  workplace: 'megaphone-outline',
  configuration: 'business-outline',
  'career-exit': 'exit-outline',
  assets: 'cube-outline',
  reimbursement: 'receipt-outline',
};
/** Web EmpSidebar: Resignation Approvals is listed only for roles holding one of its tabs (the server decides what it lists). */
const RESIGNATION_APPROVAL_SCREENS = [
  'resignation-pending-approvals',
  'resignation-approval-history',
  'resignation-all-requests',
  'resignation-fnf-settlements',
];
const pageOf = (to) => String(to).split(/[?#]/)[0];
/** Organisation pages an older backend (no `assigned_modules`) may grant that have a screen in this app. */
const GRANTED_ORG_PAGES = [
  { web: '/org/leave', label: 'Leave approvals' },
  { web: '/org/team', label: 'My Team' },
];

/**
 * Web "Assigned modules": what a plain employee's roles grant, listed in the employee menu, one entry per sidebar
 * item of the Permission Matrix (as in the web EmpSidebar). Only pages this app has are listed (web-links.js: the
 * leave, timesheet, asset and reimbursement approvals, and My Team): the other organisation pages are in the web portal.
 */
function assignedGroup(me, webRole) {
  const roles = Array.isArray(me?.roles) ? me.roles : [];
  const selfServiceOnly =
    roles.length > 0 && roles.every((r) => /^employee[\s-]*self[\s-]*service$/i.test(String(r?.name ?? '').trim()));
  if (String(webRole ?? '').trim().toLowerCase() !== 'employee' || selfServiceOnly) return null;
  const seen = new Set();
  // Two grants can open one page (the web then lists it twice); here each page is listed once.
  const link = (to, label, icon, section) => {
    const href = hrefForWeb(to);
    if (!href || href === '/' || seen.has(href)) return [];
    seen.add(href);
    return [{ icon, label, href, section, id: `assigned|${href}` }];
  };

  let items;
  if (Array.isArray(me?.assigned_modules)) {
    const screens = assignedScreens({ assignedModules: me.assigned_modules });
    const groupOf = (sc) => `${sc.module}::${sc.moduleLabel ?? ''}`;
    items = [...new Set(screens.map(groupOf))].flatMap((group) => {
      const moduleKey = group.split('::')[0];
      const list = screens
        .filter((sc) => groupOf(sc) === group)
        .map((sc) => ({ ...sc, to: sc.to ?? sc.alt }))
        // Web: a flow role keeps its grant when the company switches Assets off; its approval page is closed then.
        .filter((sc) => sc.to && (sc.module !== 'assets' || (me.permitted_modules ?? []).includes('assets')));
      if (!list.length) return [];
      const icon = ASSIGNED_ICONS[moduleKey] ?? 'business-outline';
      const label = list[0].moduleLabel ?? list[0].label;
      const section = list[0].section;
      if (moduleKey === 'employee') {
        const main = list.find((sc) => pageOf(sc.to) === '/org/employees') ?? list[0];
        return link(main.to, label, icon, section);
      }
      if (new Set(list.map((sc) => pageOf(sc.to))).size === 1)
        return link(list[0].to, label, icon, section);
      return [
        ...link(list[0].to, label, icon, section),
        ...list.slice(1).flatMap((sc) => link(sc.to, sc.label, icon, section)),
      ];
    });
  } else {
    // An older backend without `assigned_modules`: the organisation pages of the modules the roles grant.
    const granted = grantedModules({ permissions: permissionsOf(me) });
    items = GRANTED_ORG_PAGES.filter((i) => granted.has(moduleOfRoute(i.web)))
      .filter((i) => canOpen(webRole, i.web) && moduleOn(me, i.web))
      .flatMap((i) => link(i.web, i.label, 'apps-outline'));
  }
  return items.length ? { label: 'Assigned modules', items } : null;
}

/**
 * The menu of the signed-in person (web EmpSidebar), one source for the side menu, search and the More page:
 * My Dashboard, My Profile, then the web's collapsible groups (no section titles, as in the web employee sidebar).
 */
export function useMenuItems() {
  const { me } = useAccess();
  const webRole = useCurrentUser().role;
  const assigned = assignedGroup(me, webRole);
  // Web: an own-data link is dropped only when "Assigned modules" opens that very page; an emptied group goes too.
  const assignedPages = new Set((assigned?.items ?? []).map((i) => i.href));
  const keep = (i) => i.show !== false && !assignedPages.has(i.href);
  const items = employeeItems(me, webRole)
    .map((i) => (i.children ? { ...i, children: i.children.filter(keep) } : i))
    .filter((i) => (i.children ? i.children.length > 0 : keep(i)));
  // Web: "Assigned modules" is one more collapsible entry under the employee groups.
  if (assigned) items.push(folder('assigned', 'business-outline', assigned.label, assigned.items));
  return items;
}

/**
 * The web EmpSidebar (EMP_NAV_ITEMS), drawn the web way: My Dashboard and My Profile, then each web group as one
 * collapsible entry ("Time & Attendance", "Payroll & Payslips", …) that stays closed until one of its pages is open,
 * with exactly the web's pages inside. Each page is shown the web way: `canOpen(role, page) && moduleOn(me, page)`.
 */
function employeeItems(me, webRole) {
  // The web skips the module check for admins; here a module the company switched off stays hidden for them too,
  // like its screen (lib/access hasModule), because the backend answers 403 "Module not enabled" for it.
  const moduleShown = (web) => {
    if (!moduleOn(me, web)) return false;
    const key = moduleOfRoute(web);
    return !key || !isAdminRole(roleOf(me)) || hasModule(me, key);
  };
  // `screens` (web EmpSidebar `screens`): listed only when one of these tabs is granted with View.
  const emp = (web, icon, label, href, screens) =>
    item(
      icon,
      label,
      href,
      canOpen(webRole, web) && moduleShown(web) && (!screens || screens.some((screen) => canScreen(me, screen, 'View'))),
    );
  return [
    emp('/emp/dashboard', 'grid-outline', 'My Dashboard', '/'),
    emp('/emp/profile', 'person-circle-outline', 'My Profile', '/profile'),
    folder('time', 'time-outline', 'Time & Attendance', [
      emp('/emp/attendance', 'finger-print-outline', 'Attendance', '/attendance'),
      emp('/emp/timesheets', 'document-text-outline', 'My Timesheets', '/timesheets'),
      emp('/emp/leave', 'airplane-outline', 'Leave', '/leave'),
      emp('/emp/holidays', 'sunny-outline', 'Holiday Calendar', '/holidays'),
      emp('/emp/handbook', 'book-outline', 'Employee Handbook', '/handbook'),
    ]),
    folder('pay', 'wallet-outline', 'Payroll & Payslips', [
      emp('/emp/payslips', 'cash-outline', 'Salary & Payslips', '/payslips'),
      emp('/emp/reports', 'bar-chart-outline', 'My Reports', '/my-reports'),
      emp('/emp/ytd', 'stats-chart-outline', 'YTD Reports', '/ytd'),
      emp('/emp/it-statement', 'document-text-outline', 'IT Statement', '/it-statement'),
      emp('/emp/it-declaration', 'create-outline', 'IT Declaration', '/it-declaration'),
      emp('/emp/tax', 'shield-checkmark-outline', 'Proof of Investment', '/proof-of-investment'),
      emp('/emp/reimbursements', 'receipt-outline', 'Claims & Insurance', '/my-claims'),
      emp('/emp/loans', 'card-outline', 'Loans & Advances', '/my-loans'),
    ]),
    folder('work', 'locate-outline', 'Performance & Growth', [
      emp('/emp/goals', 'flag-outline', 'My Goals', '/my-goals'),
      emp('/emp/tasks', 'checkbox-outline', 'My Tasks', '/my-tasks'),
      emp('/emp/projects', 'folder-open-outline', 'Projects & Assignments', '/my-projects'),
      emp('/emp/assets', 'cube-outline', 'My Assets', '/my-assets'),
      emp('/emp/tours', 'map-outline', 'My Tours', '/my-tours'),
      emp('/emp/appraisals', 'ribbon-outline', 'My Appraisals', '/my-appraisals'),
      // Web ROLE_EMP_NAV: only the admin / CXO / HR / HOD / Manager roles list /emp/reviews.
      emp('/emp/reviews', 'people-outline', 'Team Reviews', '/team-reviews'),
      emp('/emp/training', 'school-outline', 'My Trainings', '/my-training'),
      // The web lists the reimbursements page here too, next to Claims & Insurance.
      emp('/emp/growth-reimbursements', 'receipt-outline', 'Reimbursements', '/reimbursements'),
    ]),
    folder('workplace', 'megaphone-outline', 'Workplace', [
      emp('/emp/notices', 'megaphone-outline', 'Notices & Circulars', '/notices'),
      emp('/helpdesk', 'help-buoy-outline', 'Helpdesk', '/helpdesk'),
      emp('/emp/referrals', 'person-add-outline', 'Refer a Candidate', '/referrals'),
    ]),
    folder('support', 'headset-outline', 'Support', [
      emp('/emp/complaints', 'chatbubble-ellipses-outline', 'Complaint Management', '/complaints'),
    ]),
    folder('career', 'exit-outline', 'Career & Exit', [
      emp('/emp/movements', 'git-compare-outline', 'My Movements & Letters', '/movements'),
      emp('/emp/warnings', 'alert-circle-outline', 'My Warnings', '/warnings'),
      emp('/emp/resignation', 'exit-outline', 'Resignation & Exit', '/resignation'),
      emp(
        '/emp/resignation-approvals',
        'clipboard-outline',
        'Resignation Approvals',
        '/resignation-approvals',
        RESIGNATION_APPROVAL_SCREENS,
      ),
    ]),
  ];
}
