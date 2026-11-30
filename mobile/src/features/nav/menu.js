import { MASTER_GROUPS, MASTERS, masterModules } from '@/features/masters/registry';
import { useAccess } from '@/lib/access';
import { profileOf } from '@/store/session';
import { canOpen, ROLE_NAV, useCurrentUser } from '@/web/features/auth/data/auth-session';
const item = (icon, label, href, show = true) => ({ icon, label, href, show });
const visible = (groups) =>
  groups.map((g) => ({ ...g, items: g.items.filter((i) => i.show !== false) })).filter((g) => g.items.length);

/** Web OrgSidebar for a Super Admin: same groups, labels and order. */
export function superAdminGroups(isOrgMode, hasModule) {
  if (isOrgMode) {
    return [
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
  }
  return visible([
    {
      key: 'overview',
      label: 'Overview',
      items: [item('grid-outline', 'Dashboard', '/'), item('business-outline', 'Master Data', '/admin/masters')],
    },
    {
      key: 'admin',
      label: 'Administration',
      items: [
        item('shield-checkmark-outline', 'Roles & Permissions', '/admin/roles', hasModule('employee')),
      ],
    },
    {
      key: 'org',
      label: 'Organisation',
      items: [
        item('options-outline', 'Organisation Setup', '/admin/organisation'),
        item('git-network-outline', 'Companies & Branches', '/admin/companies'),
        item('toggle-outline', 'Configuration', '/admin/configuration'),
        item('pie-chart-outline', 'Group Asset Rollup', '/admin/asset-rollup', hasModule('assets')),
      ],
    },
    {
      key: 'people',
      label: 'People',
      items: [
        item('people-outline', 'Employees', '/admin/employees', hasModule('employee')),
        item('funnel-outline', 'Recruitment', '/admin/recruitment', hasModule('recruitment')),
      ],
    },
    {
      key: 'time-admin',
      label: 'Time & Leave',
      items: [
        item('time-outline', 'Attendance & Shifts', '/admin/attendance', hasModule('attendance')),
        item('airplane-outline', 'Leave & Comp-off', '/leave/approvals', hasModule('leave')),
        item('map-outline', 'Tours & Travel', '/admin/tours', hasModule('tours')),
      ],
    },
    {
      key: 'payroll-admin',
      label: 'Payroll & Finance',
      items: [
        item('cash-outline', 'Payroll, Payslips & Loans', '/admin/payroll-runs', hasModule('payroll')),
        item('receipt-outline', 'Claims & Insurance', '/admin/claims', hasModule('expense')),
      ],
    },
    {
      key: 'projects',
      label: 'Projects & Tasks',
      items: [
        item('folder-open-outline', 'Projects & Assignments', '/admin/projects'),
        item('checkbox-outline', 'Tasks', '/admin/tasks'),
      ],
    },
    {
      key: 'self',
      label: 'My Workspace',
      items: [
        item('person-circle-outline', 'My Self-Service', '/my-dashboard'),
        item('people-circle-outline', 'My Team', '/team', hasModule('employee')),
        item('finger-print-outline', 'My Attendance', '/attendance', hasModule('attendance')),
        item('airplane-outline', 'My Leave', '/leave', hasModule('leave')),
        item('wallet-outline', 'My Payslips', '/payslips', hasModule('payroll')),
        item('book-outline', 'Employee Handbook', '/handbook'),
        item('ticket-outline', 'My Helpdesk Tickets', '/helpdesk/tickets'),
      ],
    },
  ]);
}

/**
 * Every navigable screen, grouped like the web sidebars (EmpSidebar "My workspace" groups first, then the
 * OrgSidebar admin groups, then the Super Admin "Organisation" group). One source for the side menu and the
 * Menu tab. Each item is shown only when its backend module is on and the user may use it (same gates as the web).
 */
export function useMenuGroups() {
  const { me, isOrgUser, isSuperAdmin, isOrgMode, hasModule, can } = useAccess();
  // Admin / HR account without a linked employee record: self-service screens answer 403 "No employee profile".
  const self = !(isOrgUser && !profileOf(me).employee_id);
  // Super Admin before picking a company (web isOrgMode): only the organisation-level screens.
  const company = isOrgUser && !isOrgMode;
  const att = hasModule('attendance');
  const webRole = useCurrentUser().role;
  // Organisation screens that run on the web's own logic: the web role matrix decides who may open them.
  const org = (webPath, ...modules) => canOpen(webRole, webPath) && (!modules.length || hasModule(...modules));
  // Super Admin: exactly the web sidebar (ORG_MODE_GROUPS without a company, ORG_NAV_GROUPS inside one).
  if (isSuperAdmin) return superAdminGroups(isOrgMode, hasModule);
  // Master data sub-menu: every master the company's modules allow, in the Masters screen's group order.
  const masterChildren = [
    { label: 'All master data', href: '/admin/masters' },
    ...MASTER_GROUPS.flatMap((grp) =>
      MASTERS.filter((m) => m.group === grp)
        .filter((m) => {
          const mods = masterModules(m);
          return !mods || hasModule(...mods);
        })
        .map((m) => ({ label: m.title, href: m.href ?? `/admin/masters/${m.key}` })),
    ),
  ];
  const groups = [
    {
      key: 'overview',
      label: 'Overview',
      items: [
        {
          icon: 'grid-outline',
          label: 'Dashboard',
          href: '/',
        },
        { icon: 'person-circle-outline', label: 'My Profile', href: '/profile' },
      ],
    },
    {
      key: 'time',
      label: 'Time & Attendance',
      show: self,
      items: [
        { icon: 'finger-print-outline', label: 'Attendance', href: '/attendance', show: att },
        { icon: 'calendar-outline', label: 'Attendance history', href: '/attendance/history', show: att },
        { icon: 'list-outline', label: 'My punches', href: '/attendance/punches', show: att },
        { icon: 'time-outline', label: 'Regularisation', href: '/attendance/regularisation', show: att },
        { icon: 'create-outline', label: 'Punch corrections', href: '/attendance/corrections', show: att },
        { icon: 'swap-horizontal-outline', label: 'Comp-off', href: '/attendance/comp-off', show: att },
        { icon: 'document-text-outline', label: 'My timesheets', href: '/timesheets', show: att },
        { icon: 'airplane-outline', label: 'Leave', href: '/leave', show: hasModule('leave') },
        { icon: 'sunny-outline', label: 'Holiday calendar', href: '/holidays', show: hasModule('attendance', 'leave') },
      ],
    },
    {
      key: 'pay',
      label: 'Payroll & Payslips',
      show: self,
      items: [
        { icon: 'cash-outline', label: 'Salary & payslips', href: '/payslips', show: hasModule('payroll') },
        { icon: 'bar-chart-outline', label: 'My Reports', href: '/my-reports', show: hasModule('payroll') },
        { icon: 'stats-chart-outline', label: 'YTD Reports', href: '/ytd', show: hasModule('payroll') },
        { icon: 'document-text-outline', label: 'IT Statement', href: '/it-statement', show: hasModule('payroll') },
        { icon: 'create-outline', label: 'IT Declaration', href: '/it-declaration', show: hasModule('payroll') },
        {
          icon: 'shield-checkmark-outline',
          label: 'Proof of Investment',
          href: '/proof-of-investment',
          show: hasModule('payroll'),
        },
        { icon: 'receipt-outline', label: 'Claims & Insurance', href: '/my-claims', show: hasModule('expense') },
        { icon: 'card-outline', label: 'Loans & Advances', href: '/my-loans', show: hasModule('payroll') },
      ],
    },
    {
      key: 'work',
      label: 'My Work & Growth',
      show: self,
      items: [
        { icon: 'flag-outline', label: 'My Goals', href: '/my-goals', show: hasModule('performance') },
        { icon: 'checkbox-outline', label: 'My Tasks', href: '/my-tasks' },
        { icon: 'folder-open-outline', label: 'Projects & Assignments', href: '/my-projects' },
        { icon: 'cube-outline', label: 'My Assets', href: '/my-assets', show: hasModule('assets') },
        { icon: 'map-outline', label: 'My Tours', href: '/my-tours', show: hasModule('tours') },
        { icon: 'ribbon-outline', label: 'My Appraisals', href: '/my-appraisals', show: hasModule('performance') },
        {
          icon: 'people-outline',
          label: 'Team Reviews',
          href: '/team-reviews',
          show: webRole !== 'Employee' && hasModule('performance'),
        },
        { icon: 'school-outline', label: 'My Trainings', href: '/my-training', show: hasModule('learning') },
      ],
    },
    {
      key: 'workplace',
      label: 'Workplace',
      items: [
        { icon: 'folder-open-outline', label: 'My documents', href: '/documents', show: self && hasModule('documents') },
        {
          icon: 'speedometer-outline',
          label: 'Performance indicators',
          href: '/performance',
          show: self && hasModule('performance'),
        },
        // Web: notices need the engagement module; the handbook and my tickets are always offered.
        { icon: 'megaphone-outline', label: 'Notices & Circulars', href: '/notices', show: hasModule('engagement') },
        { icon: 'book-outline', label: 'Employee Handbook', href: '/handbook' },
        { icon: 'help-buoy-outline', label: 'Helpdesk', href: '/helpdesk', show: hasModule('helpdesk') },
        { icon: 'ticket-outline', label: 'My Helpdesk Tickets', href: '/helpdesk/tickets' },
        {
          icon: 'chatbubble-ellipses-outline',
          label: 'Raise a grievance',
          href: '/complaints',
          show: self && hasModule('helpdesk'),
        },
        {
          icon: 'person-add-outline',
          label: 'Refer a candidate',
          href: '/referrals',
          show: self && hasModule('recruitment'),
        },
      ],
    },
    {
      key: 'career',
      label: 'Career & Exit',
      show: self,
      items: [
        { icon: 'git-compare-outline', label: 'My movements & letters', href: '/movements' },
        { icon: 'exit-outline', label: 'Resignation & exit', href: '/resignation', show: hasModule('exit') },
      ],
    },
    {
      key: 'admin',
      label: 'Administration',
      show: company,
      items: [
        { icon: 'stats-chart-outline', label: 'Admin dashboard', href: '/admin' },
        { icon: 'layers-outline', label: 'Master data', href: '/admin/masters', children: masterChildren },
        {
          icon: 'shield-checkmark-outline',
          label: 'Roles & permissions',
          href: '/admin/roles',
          show: hasModule('employee'),
        },
        { icon: 'swap-horizontal-outline', label: 'Role delegation', href: '/admin/delegations' },
        {
          icon: 'pie-chart-outline',
          label: 'Group Asset Rollup',
          href: '/admin/asset-rollup',
          // Web: a Super Admin item that only roles listing it (CFO, CHRO) also get in their menu.
          show: Array.isArray(ROLE_NAV[webRole]) && org('/org/asset-rollup', 'assets'),
        },
        { icon: 'settings-outline', label: 'Settings', href: '/admin/settings', show: can('settings.manage') },
      ],
    },
    {
      key: 'people',
      label: 'People',
      show: company,
      items: [
        { icon: 'people-outline', label: 'Employees', href: '/admin/employees', show: hasModule('employee') },
        {
          icon: 'funnel-outline',
          label: 'Recruitment',
          href: '/admin/recruitment',
          show: org('/org/recruitment', 'recruitment'),
        },
        { icon: 'people-circle-outline', label: 'My Team', href: '/team', show: org('/org/team', 'employee') },
        { icon: 'briefcase-outline', label: 'Lifecycle cases', href: '/admin/cases', show: hasModule('employee') },
        {
          icon: 'trending-up-outline',
          label: 'Promotions',
          href: '/movements/manage',
          show: hasModule('employee') && can('employee.edit'),
        },
        { icon: 'person-add-outline', label: 'Referrals', href: '/admin/referrals', show: hasModule('recruitment') },
        {
          icon: 'chatbubbles-outline',
          label: 'Grievance redressal',
          href: '/admin/grievances',
          show: hasModule('helpdesk'),
        },
      ],
    },
    {
      key: 'time-admin',
      label: 'Time & Leave',
      show: company,
      items: [
        { icon: 'calendar-number-outline', label: 'Attendance & shifts', href: '/admin/attendance', show: att },
        { icon: 'bar-chart-outline', label: 'Attendance reports', href: '/admin/attendance-reports', show: att },
        {
          icon: 'lock-closed-outline',
          label: 'Payroll attendance lock',
          href: '/admin/attendance-locks',
          show: att && can('attendance.lock'),
        },
        {
          icon: 'checkmark-done-outline',
          label: 'Leave approvals',
          href: '/leave/approvals',
          show: hasModule('leave'),
        },
        {
          icon: 'checkmark-circle-outline',
          label: 'Timesheet approvals',
          href: '/timesheets/approvals',
          show: att,
        },
        { icon: 'clipboard-outline', label: 'Compliance', href: '/admin/compliance', show: att },
        { icon: 'map-outline', label: 'Tours & Travel', href: '/admin/tours', show: org('/org/tours', 'tours') },
      ],
    },
    {
      key: 'payroll-admin',
      label: 'Payroll & Finance',
      show: company && hasModule('payroll'),
      items: [
        { icon: 'wallet-outline', label: 'Payroll runs', href: '/admin/payroll-runs' },
        { icon: 'add-circle-outline', label: 'Payroll adjustments', href: '/admin/payroll/adjustments' },
        {
          icon: 'construct-outline',
          label: 'Salary components',
          href: '/admin/payroll/salary-components',
        },
        { icon: 'calculator-outline', label: 'Salary preview', href: '/admin/payroll/salary-preview' },
        { icon: 'document-lock-outline', label: 'Payroll policy', href: '/admin/payroll/policy' },
        {
          icon: 'receipt-outline',
          label: 'Claims & Insurance',
          href: '/admin/claims',
          show: org('/org/claims', 'expense'),
        },
      ],
    },
    {
      key: 'projects',
      label: 'Projects & Tasks',
      show: company,
      items: [
        {
          icon: 'folder-open-outline',
          label: 'Projects & Assignments',
          href: '/admin/projects',
          show: org('/org/projects'),
        },
        { icon: 'checkbox-outline', label: 'Tasks', href: '/admin/tasks', show: org('/org/tasks') },
      ],
    },
  ];
  return groups
    .filter((g) => g.show !== false)
    .map((g) => ({ ...g, items: g.items.filter((i) => i.show !== false) }))
    .filter((g) => g.items.length);
}
