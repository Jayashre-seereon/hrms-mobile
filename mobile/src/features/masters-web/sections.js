/**
 * The web Master Data menu (organization/views/MastersView.jsx GROUPS): same groups, labels, order and gates.
 * Each entry lists the mobile screens that cover it:
 * - `master`: a key of the mobile master registry (shown only when its backend module is on);
 * - `href`: another mobile screen (`module` = backend module it needs, as in the existing menus).
 * - `anyModule`: listed even when the master's module is off (as on the web); its screen then says the module is off.
 * Entries commented out in the web are not listed.
 * An entry's `key` is its web tab key: a non-admin login sees it only with View on one of its Master Data screens
 * (web rbac.js MASTER_DATA_TAB_BY_SCREEN, see access.js); `perm` is then checked only for admins and the Branch Admin.
 * `nav`: where the group shows in the side menu (features/nav/menu.js): 'masters' = the Master Data heading,
 * 'exit' / 'assets' = their own Exit, cases & grievance / Assets headings, otherwise the key of the side menu group it joins
 * ('time-admin' = Attendance & time, 'leave-admin' = Leave, 'payroll-admin' = Payroll & Finance).
 * HIDDEN on request (2026-12-02): Organisation, Documents and Recruitment are commented out, not removed;
 * un-comment a block to bring it back. Their screens are kept.
 */
export const MASTER_SECTIONS = [
  // HIDDEN on request: Organisation (colours & branding, security, notifications; group, entities & branches)
  // {
  //   group: 'Organisation',
  //   items: [
  //     {
  //       key: 'entities',
  //       label: 'Group, entities & branches',
  //       icon: 'git-branch-outline',
  //       superOnly: true,
  //       links: [{ href: '/admin/companies' }],
  //     },
  //     {
  //       key: 'branding',
  //       label: 'Colours & branding, security, notifications',
  //       icon: 'color-palette-outline',
  //       links: [{ href: '/admin/masters/branding' }],
  //     },
  //   ],
  // },
  {
    group: 'Company configuration',
    nav: 'masters',
    items: [
      { key: 'departments', label: 'Department', icon: 'business-outline', links: [{ master: 'departments' }] },
      { key: 'designations', label: 'Designation', icon: 'ribbon-outline', links: [{ master: 'designations' }] },
      { key: 'deptgrades', label: 'Department Grade', icon: 'layers-outline', links: [{ master: 'department-grades' }] },
      { key: 'categories', label: 'Category', icon: 'pricetags-outline', links: [{ master: 'department-categories' }] },
      {
        key: 'sections',
        label: 'Department Section',
        icon: 'git-network-outline',
        links: [{ master: 'department-sections' }],
      },
    ],
  },
  // HIDDEN on request: Documents
  // {
  //   group: 'Documents',
  //   items: [
  //     {
  //       key: 'docmaster',
  //       label: 'Doc Master — templates, styles, letters, forms',
  //       icon: 'create-outline',
  //       links: [{ href: '/admin/masters/doc-master' }],
  //     },
  //     {
  //       key: 'handbook',
  //       label: 'Employee Handbook — publish & acknowledgements',
  //       icon: 'book-outline',
  //       links: [{ href: '/admin/masters/handbook-publishing' }],
  //     },
  //     {
  //       key: 'documents',
  //       label: 'Onboarding document master',
  //       icon: 'document-text-outline',
  //       links: [{ master: 'onboarding-documents' }],
  //     },
  //     {
  //       key: 'policies',
  //       label: 'Policies & circulars',
  //       icon: 'reader-outline',
  //       links: [{ master: 'policies-circulars' }],
  //     },
  //     { key: 'awards', label: 'Award master', icon: 'trophy-outline', links: [{ master: 'awards' }] },
  //   ],
  // },
  // HIDDEN on request: Recruitment
  // {
  //   group: 'Recruitment',
  //   items: [
  //     {
  //       key: 'recmasters',
  //       label: 'Job types, sources, interview types, checklists',
  //       icon: 'briefcase-outline',
  //       perm: 'recruitment.manage',
  //       links: [
  //         { master: 'job-types' },
  //         { master: 'candidate-sources' },
  //         { master: 'interview-types' },
  //         { master: 'onboarding-checklists' },
  //         { href: '/admin/masters/offer-template', label: 'Offer letter template' },
  //       ],
  //     },
  //     {
  //       key: 'rounds',
  //       label: 'Interview rounds & stages',
  //       icon: 'list-outline',
  //       perm: 'recruitment.manage',
  //       links: [{ master: 'interview-rounds' }],
  //     },
  //     {
  //       key: 'locations',
  //       label: 'Job locations',
  //       icon: 'location-outline',
  //       perm: 'recruitment.manage',
  //       links: [{ master: 'job-locations' }],
  //     },
  //     {
  //       key: 'assessparams',
  //       label: 'Assessment & evaluation parameters',
  //       icon: 'clipboard-outline',
  //       perm: 'recruitment.manage',
  //       links: [{ master: 'assessment-parameters' }, { master: 'evaluation-parameters' }],
  //     },
  //   ],
  // },
  {
    group: 'Attendance & time',
    nav: 'time-admin',
    items: [
      { key: 'shifts', label: 'Shift management', icon: 'time-outline', links: [{ master: 'shifts' }] },
      {
        key: 'workday',
        label: 'Workday configuration',
        icon: 'calendar-outline',
        links: [{ master: 'workday-configuration' }],
      },
      {
        key: 'patterns',
        label: 'Attendance patterns & overrides',
        icon: 'calendar-number-outline',
        links: [
          { href: '/admin/compliance/patterns', label: 'Attendance patterns', module: 'attendance' },
          { href: '/admin/masters/pattern-assignments', label: 'Employee assignments & workday overrides' },
        ],
      },
      {
        key: 'rules',
        label: 'Penalty & overtime rules',
        icon: 'alert-circle-outline',
        links: [{ href: '/admin/masters/penalty-rules' }],
      },
      {
        key: 'timesheet',
        label: 'Timesheet formats',
        icon: 'document-outline',
        links: [{ href: '/admin/compliance/timesheet-formats', module: 'attendance' }],
      },
      {
        key: 'holidays',
        label: 'Holiday calendars (3 types)',
        icon: 'sunny-outline',
        links: [{ master: 'holiday-calendars' }],
      },
    ],
  },
  {
    group: 'Leave',
    nav: 'leave-admin',
    items: [
      {
        key: 'leavemaster',
        label: 'Leave master & leave policy',
        icon: 'airplane-outline',
        links: [
          { href: '/admin/masters/leave-policy', label: 'Leave master & leave policy' },
          { master: 'leave-types' },
        ],
      },
    ],
  },
  {
    group: 'Payroll & statutory',
    nav: 'payroll-admin',
    items: [
      {
        key: 'paygrade',
        label: 'Pay grades & bands',
        icon: 'layers-outline',
        perm: 'payroll.manage',
        links: [{ master: 'pay-grades' }],
      },
      {
        key: 'salaryconfig',
        label: 'Salary configuration & payroll policy',
        icon: 'wallet-outline',
        perm: 'payroll.manage',
        links: [{ href: '/admin/masters/salary-config' }],
      },
      {
        key: 'statutory',
        label: 'Statutory configuration — PF methods, ESI, TDS',
        icon: 'shield-checkmark-outline',
        perm: 'statutory.configure',
        links: [{ href: '/admin/masters/statutory' }],
      },
      {
        key: 'states',
        label: 'State policies — PT, LWF, minimum wage',
        icon: 'map-outline',
        perm: 'statutory.configure',
        links: [{ href: '/admin/masters/state-policies' }],
      },
    ],
  },
  {
    group: 'Assets',
    nav: 'assets',
    items: [
      {
        key: 'assetmaster',
        label: 'Asset master — types, checklists, accessories',
        icon: 'cube-outline',
        links: [{ master: 'asset-types', href: '/admin/masters/asset-types', anyModule: true }],
      },
    ],
  },
  {
    group: 'Exit, cases & grievance',
    nav: 'exit',
    items: [
      {
        key: 'termination',
        label: 'Termination types',
        icon: 'person-remove-outline',
        links: [{ master: 'termination-types', anyModule: true }],
      },
      { key: 'warning', label: 'Warning types', icon: 'warning-outline', links: [{ master: 'warning-types', anyModule: true }] },
    ],
  },
];

/**
 * Who may open the screens of the entries commented out above (same rules as their entries): the screens are kept
 * and some still open from other links (the offer letter's Doc Master link, workspace settings).
 */
const HIDDEN_GATES = {
  branding: {},
  docmaster: {},
  handbook: {},
  recmasters: { perm: 'recruitment.manage' },
};

const ITEMS = MASTER_SECTIONS.flatMap((g) => g.items);
export const itemOf = (key) =>
  ITEMS.find((i) => i.key === key) ?? (HIDDEN_GATES[key] ? { key, ...HIDDEN_GATES[key] } : undefined);
