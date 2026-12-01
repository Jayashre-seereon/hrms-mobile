/**
 * Web ORG_MODE_PATHS (module-access.js) as mobile routes: the only screens of a Super Admin who has not opened a
 * company. Everything else belongs to one company, and the web sends them back to the organisation dashboard.
 */
const ORG_MODE_PATHS = [
  '/admin/org-dashboard', // /org/dashboard
  '/admin/companies', // /org/groups and /org/company-modules
  '/admin/masters/branches/form', // the branch dialog of /org/groups
  '/admin/org-reports', // /org/reports
  '/admin/organisation', // /org/organisation-setup
  '/admin/settings', // /org/settings
  '/profile', // /emp/profile
  '/helpdesk',
  // Top bar and menu of the app itself.
  '/company-picker',
  '/search',
  '/alerts',
  '/more',
];
export const isOrgModePath = (path) =>
  path === '/' || path === '/admin' || ORG_MODE_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
