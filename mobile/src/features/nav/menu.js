import { useMasterGroups } from '@/features/masters-web/useMasterGroups';
import { hrefForWeb } from '@/features/nav/web-links';
import { canScreen, isAdminRole, permissionsOf, roleOf, useAccess } from '@/lib/access';
import { canOpen, ROLE_NAV, useCurrentUser } from '@/web/features/auth/data/auth-session';
// Importing this also registers the web's rule that opens admin screens from a person's roles and modules.
import {
  assignedScreens,
  grantedModules,
  moduleOfRoute,
  routeGrantedByScreens,
} from '@/web/features/auth/data/module-access';

const item = (icon, label, href, show = true) => ({ icon, label, href, show });
const visible = (groups) =>
  groups.map((g) => ({ ...g, items: g.items.filter((i) => i.show !== false) })).filter((g) => g.items.length);

/** Web OrgSidebar (ORG_NAV_GROUPS): same groups, labels and order. `web` is the web address that gates the item. */
const entry = (web, icon, label, href, superOnly = false) => ({ web, icon, label, href, superOnly });
const ORG_NAV = [
  {
    key: 'overview',
    label: 'Overview',
    items: [
      entry('/org/dashboard', 'grid-outline', 'Dashboard', '/'),
      entry('/org/masters', 'business-outline', 'Master Data', '/admin/masters'),
    ],
  },
  {
    key: 'admin',
    label: 'Administration',
    items: [entry('/org/roles', 'shield-checkmark-outline', 'Roles & Permissions', '/admin/roles')],
  },
  {
    key: 'org',
    label: 'Organisation',
    items: [
      entry('/org/organisation-setup', 'options-outline', 'Organisation Setup', '/admin/organisation', true),
      entry('/org/groups', 'git-network-outline', 'Companies & Branches', '/admin/companies', true),
      entry('/org/configuration', 'toggle-outline', 'Configuration', '/admin/configuration', true),
      entry('/org/asset-rollup', 'pie-chart-outline', 'Group Asset Rollup', '/admin/asset-rollup', true),
    ],
  },
  {
    key: 'people',
    label: 'People',
    items: [
      entry('/org/employees', 'people-outline', 'Employees', '/admin/employees'),
      entry('/org/recruitment', 'funnel-outline', 'Recruitment', '/admin/recruitment'),
    ],
  },
  // The web's "Time & Leave" group, split on request into Attendance & time and Leave (each with its masters).
  {
    key: 'time-admin',
    label: 'Attendance & time',
    items: [
      entry('/org/attendance', 'time-outline', 'Attendance & Shifts', '/admin/attendance'),
      entry('/org/tours', 'map-outline', 'Tours & Travel', '/admin/tours'),
    ],
  },
  {
    key: 'leave-admin',
    label: 'Leave',
    items: [entry('/org/leave', 'airplane-outline', 'Leave & Comp-off', '/leave/approvals')],
  },
  {
    key: 'payroll-admin',
    label: 'Payroll & Finance',
    items: [
      entry('/org/finance', 'cash-outline', 'Payroll, Payslips & Loans', '/admin/payroll-runs'),
      entry('/org/claims', 'receipt-outline', 'Claims & Insurance', '/admin/claims'),
    ],
  },
  {
    key: 'projects',
    label: 'Projects & Tasks',
    items: [
      entry('/org/projects', 'folder-open-outline', 'Projects & Assignments', '/admin/projects'),
      entry('/org/tasks', 'checkbox-outline', 'Tasks', '/admin/tasks'),
    ],
  },
  {
    key: 'self',
    label: 'My Workspace',
    items: [
      entry('/emp/dashboard', 'person-circle-outline', 'My Self-Service', '/my-dashboard'),
      entry('/org/team', 'people-circle-outline', 'My Team', '/team'),
      entry('/emp/attendance', 'finger-print-outline', 'My Attendance', '/attendance'),
      entry('/emp/leave', 'airplane-outline', 'My Leave', '/leave'),
      entry('/emp/payslips', 'wallet-outline', 'My Payslips', '/payslips'),
      entry('/emp/handbook', 'book-outline', 'Employee Handbook', '/handbook'),
      entry('/helpdesk/tickets', 'ticket-outline', 'My Helpdesk Tickets', '/helpdesk/tickets'),
    ],
  },
];

/** Web OrgSidebar for a Super Admin with no company picked (ORG_MODE_GROUPS). */
const ORG_MODE = [
  {
    key: 'org',
    label: 'Organisation',
    items: [
      item('grid-outline', 'Dashboard', '/'),
      item('business-outline', 'Companies', '/admin/companies'),
      item('cube-outline', 'Company Modules', '/admin/companies/modules'),
      item('bar-chart-outline', 'Reports & Analytics', '/admin/org-reports'),
      item('settings-outline', 'Organisation Profile', '/admin/organisation'),
    ],
  },
];

/**
 * The web's single Master Data entry is spread over the side menu (sections.js `nav`): a Master Data heading after
 * Overview, the attendance masters under Attendance & time, the leave masters under Leave, payroll & statutory under
 * Payroll & Finance, an Assets heading after Payroll & Finance, and an
 * Exit, cases & grievance heading after Projects & Tasks. Shown only to people who may open Master Data.
 */
const MASTERS_WEB = '/org/masters';
const MASTER_HEADINGS = [
  { nav: 'masters', label: 'Master Data', after: 'overview' },
  { nav: 'assets', label: 'Assets', after: 'payroll-admin' },
  { nav: 'exit', label: 'Exit, cases & grievance', after: 'projects' },
];
const masterItems = (masterGroups, nav) =>
  masterGroups
    .filter((g) => g.nav === nav)
    .flatMap(({ group, items }) =>
      items.flatMap((i) => i.rows.map((r) => ({ id: `${group}|${r.key}`, icon: r.icon, label: r.label, href: r.href }))),
    );

const orgGroups = (shown, masterGroups = []) => {
  const mastersEntry = ORG_NAV.flatMap((g) => g.items).find((i) => i.web === MASTERS_WEB);
  const masters = mastersEntry && shown(mastersEntry) ? masterGroups : [];
  return ORG_NAV.flatMap((g) => [
    {
      key: g.key,
      label: g.label,
      items: [
        ...g.items.filter((i) => i.web !== MASTERS_WEB && shown(i)).map(({ icon, label, href }) => ({ icon, label, href })),
        ...masterItems(masters, g.key),
      ],
    },
    ...MASTER_HEADINGS.filter((h) => h.after === g.key).map((h) => ({
      key: `masters-${h.nav}`,
      label: h.label,
      items: masterItems(masters, h.nav),
    })),
  ]).filter((g) => g.items.length);
};

/** Web DEFAULT_ADMIN_MODULES: every admin portal gets these even when the company has not enabled them. */
const DEFAULT_ADMIN_MODULES = ['recruitment'];
/** Web moduleGrantedByRole: the person's roles grant a screen (with View) or a permission in this module. */
const moduleGrantedByRole = (key, assigned, permissions) =>
  (Array.isArray(assigned) ? assigned : []).some(
    (m) => m?.key === key && (m.submodules ?? []).some((s) => (s.screens ?? []).some((sc) => sc.view)),
  ) || permissions.some((p) => String(p).startsWith(`${key}.`));

/**
 * Web useModuleAccess: a screen of a module the company has not enabled is left out. Admins skip the module check
 * (as on the web); other people also get any page a screen granted with View opens.
 */
function moduleOn(me, webPath) {
  if (webPath === '/emp/movements') return true;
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

/** Web orgNavVisible: the role may open it, and "Super Admin only" items need to be listed for the role. */
const orgNavVisible = (webRole, { web, superOnly }) =>
  canOpen(webRole, web) &&
  (!superOnly || webRole === 'SuperAdmin' || (Array.isArray(ROLE_NAV[webRole]) && ROLE_NAV[webRole].includes(web)));

/**
 * Screens of the web employee portal: an admin there sees the employee menu, as in the web.
 * (Profile is left out: it is a bottom tab of the admin app too.)
 */
const PORTAL =
  /^\/(my-[a-z-]+|attendance|leave(?!\/approvals)|payslips|handbook|timesheets(?!\/approvals)|holidays|documents|movements(?!\/manage)|resignation|complaints|referrals|ytd|it-statement|it-declaration|proof-of-investment|team-reviews|notices)(\/|$)/;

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
};
const pageOf = (to) => String(to).split(/[?#]/)[0];

/**
 * Web "Assigned modules": what a plain employee's roles grant, listed in the employee menu, one entry per module
 * (as in the web EmpSidebar). Employees is one entry (its screens are tabs of the Employees page); a module whose
 * screens live on several pages opens its first page, the other pages follow as indented links.
 */
function assignedGroup(me, webRole) {
  const roles = Array.isArray(me?.roles) ? me.roles : [];
  const selfServiceOnly =
    roles.length > 0 && roles.every((r) => /^employee[\s-]*self[\s-]*service$/i.test(String(r?.name ?? '').trim()));
  if (String(webRole ?? '').trim().toLowerCase() !== 'employee' || selfServiceOnly) return null;
  const seen = new Set();
  const link = (to, label, section, icon, id, sub = false) => {
    const href = hrefForWeb(to);
    if (!href || href === '/' || seen.has(`${id}|${href}`)) return [];
    seen.add(`${id}|${href}`);
    return [{ icon, label, href, section, id: `${id}|${href}`, ...(sub ? { sub: true } : {}) }];
  };

  let items;
  if (Array.isArray(me?.assigned_modules)) {
    const screens = assignedScreens({ assignedModules: me.assigned_modules });
    items = [...new Set(screens.map((sc) => sc.module))].flatMap((moduleKey) => {
      const list = screens
        .filter((sc) => sc.module === moduleKey)
        .map((sc) => ({ ...sc, to: sc.to ?? sc.alt }))
        .filter((sc) => sc.to);
      if (!list.length) return [];
      const icon = ASSIGNED_ICONS[moduleKey] ?? 'business-outline';
      const label = list[0].moduleLabel ?? list[0].label;
      if (moduleKey === 'employee') {
        const main = list.find((sc) => pageOf(sc.to) === '/org/employees') ?? list[0];
        return link(main.to, label, main.section, icon, moduleKey);
      }
      if (new Set(list.map((sc) => pageOf(sc.to))).size === 1)
        return link(list[0].to, label, list[0].section, icon, moduleKey);
      return [
        ...link(list[0].to, label, list[0].section, icon, moduleKey),
        ...list.slice(1).flatMap((sc) => link(sc.to, sc.label, list[0].section, icon, sc.id ?? sc.label, true)),
      ];
    });
  } else {
    // An older backend without `assigned_modules`: the admin menu entries of the modules the roles grant.
    const granted = grantedModules({ permissions: permissionsOf(me) });
    items = ORG_NAV.flatMap((g) => g.items)
      .filter((i) => i.web.startsWith('/org') && !i.superOnly && granted.has(moduleOfRoute(i.web)))
      .filter((i) => canOpen(webRole, i.web) && moduleOn(me, i.web))
      .flatMap((i) => link(i.web, i.label, undefined, 'apps-outline', i.label));
  }
  return items.length ? { key: 'assigned', label: 'Assigned modules', items } : null;
}

/**
 * The menu of the signed-in person, one source for the side menu, search and the dashboard shortcuts. As in the web,
 * admin roles get the OrgSidebar; everyone with the Employee role (admin-portal staff too) gets the EmpSidebar.
 * Pass the current `path` (side menu only) to switch an admin to the employee menu inside the employee portal.
 */
export function useMenuGroups({ path } = {}) {
  const { me, isOrgUser, isSuperAdmin, isOrgMode, hasModule } = useAccess();
  const webRole = useCurrentUser().role;
  const masterGroups = useMasterGroups();
  const att = hasModule('attendance');
  if (isSuperAdmin && isOrgMode) return ORG_MODE;
  const adminMenu = isOrgUser && webRole !== 'Employee';
  const portal = adminMenu && Boolean(path) && PORTAL.test(path);
  if (isSuperAdmin && !portal) return orgGroups(() => true, masterGroups);
  if (adminMenu && !portal) return orgGroups((i) => orgNavVisible(webRole, i) && moduleOn(me, i.web), masterGroups);

  const assigned = assignedGroup(me, webRole);
  // Web: an own-data link is dropped only when "Assigned modules" opens that very page.
  const assignedPages = new Set((assigned?.items ?? []).map((i) => i.href));
  const notAssigned = (groups) =>
    groups.map((g) => ({ ...g, items: g.items.filter((i) => !assignedPages.has(i.href)) }));
  return visible([
    ...notAssigned(
      employeeGroups(adminMenu, isOrgUser, att, hasModule, webRole, canScreen(me, 'attendance.daily.attendance-log', 'Edit')),
    ),
    ...[assigned].filter(Boolean),
  ]);
}

/** The web EmpSidebar groups (before "Assigned modules"). */
function employeeGroups(adminMenu, isOrgUser, att, hasModule, webRole, canCorrect) {
  return [
    {
      key: 'overview',
      label: 'Overview',
      items: [
        ...(adminMenu ? [item('swap-horizontal-outline', 'Admin portal', '/')] : []),
        item('grid-outline', isOrgUser ? 'My Dashboard' : 'Dashboard', isOrgUser ? '/my-dashboard' : '/'),
        item('person-circle-outline', 'My Profile', '/profile'),
      ],
    },
    {
      key: 'time',
      label: 'Time & Attendance',
      items: [
        item('finger-print-outline', 'Attendance', '/attendance', att),
        item('calendar-outline', 'Attendance history', '/attendance/history', att),
        item('list-outline', 'My punches', '/attendance/punches', att),
        item('time-outline', 'Regularisation', '/attendance/regularisation', att),
        // Punch corrections are an Edit grant on the Attendance screen (web attendance-log).
        item('create-outline', 'Punch corrections', '/attendance/corrections', att && canCorrect),
        item('swap-horizontal-outline', 'Comp-off', '/attendance/comp-off', att),
        item('document-text-outline', 'My timesheets', '/timesheets', att),
        item('airplane-outline', 'Leave', '/leave', hasModule('leave')),
        item('sunny-outline', 'Holiday calendar', '/holidays', hasModule('attendance', 'leave')),
        item('book-outline', 'Employee Handbook', '/handbook'),
      ],
    },
    {
      key: 'pay',
      label: 'Payroll & Payslips',
      items: [
        item('cash-outline', 'Salary & payslips', '/payslips', hasModule('payroll')),
        item('bar-chart-outline', 'My Reports', '/my-reports', hasModule('payroll')),
        item('stats-chart-outline', 'YTD Reports', '/ytd', hasModule('payroll')),
        item('document-text-outline', 'IT Statement', '/it-statement', hasModule('payroll')),
        item('create-outline', 'IT Declaration', '/it-declaration', hasModule('payroll')),
        item('shield-checkmark-outline', 'Proof of Investment', '/proof-of-investment', hasModule('payroll')),
        item('receipt-outline', 'Claims & Insurance', '/my-claims', hasModule('expense')),
        item('card-outline', 'Loans & Advances', '/my-loans', hasModule('payroll')),
      ],
    },
    {
      key: 'work',
      label: 'My Work & Growth',
      items: [
        item('flag-outline', 'My Goals', '/my-goals', hasModule('performance')),
        item('checkbox-outline', 'My Tasks', '/my-tasks'),
        item('folder-open-outline', 'Projects & Assignments', '/my-projects'),
        item('cube-outline', 'My Assets', '/my-assets', hasModule('assets')),
        item('map-outline', 'My Tours', '/my-tours', hasModule('tours')),
        item('ribbon-outline', 'My Appraisals', '/my-appraisals', hasModule('performance')),
        item('people-outline', 'Team Reviews', '/team-reviews', webRole !== 'Employee' && hasModule('performance')),
        item('school-outline', 'My Trainings', '/my-training', hasModule('learning')),
      ],
    },
    {
      key: 'workplace',
      label: 'Workplace',
      items: [
        item('folder-open-outline', 'My documents', '/documents', hasModule('documents')),
        item('speedometer-outline', 'Performance indicators', '/performance', hasModule('performance')),
        // Web: notices need the engagement module; the handbook and my tickets are always offered.
        item('megaphone-outline', 'Notices & Circulars', '/notices', hasModule('engagement')),
        item('help-buoy-outline', 'Helpdesk', '/helpdesk', hasModule('helpdesk')),
        item('ticket-outline', 'My Helpdesk Tickets', '/helpdesk/tickets'),
        item('chatbubble-ellipses-outline', 'Raise a grievance', '/complaints', hasModule('helpdesk')),
        item('person-add-outline', 'Refer a candidate', '/referrals', hasModule('recruitment')),
      ],
    },
    {
      key: 'career',
      label: 'Career & Exit',
      items: [
        item('git-compare-outline', 'My movements & letters', '/movements'),
        item('exit-outline', 'Resignation & exit', '/resignation', hasModule('exit')),
      ],
    },
  ];
}
