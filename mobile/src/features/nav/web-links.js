/**
 * Web addresses stored inside sample data (alerts, links) → the matching mobile screen. An address with no mobile
 * screen yet gives null, so nothing opens a missing page.
 */
const SCREENS = {
  '/emp/dashboard': '/my-dashboard',
  '/emp/profile': '/profile',
  '/emp/attendance': '/attendance',
  '/emp/leave': '/leave',
  '/emp/payslips': '/payslips',
  '/emp/timesheets': '/timesheets',
  '/emp/holidays': '/holidays',
  '/emp/handbook': '/handbook',
  '/emp/notices': '/notices',
  '/emp/movements': '/movements',
  '/emp/complaints': '/complaints',
  '/emp/referrals': '/referrals',
  '/emp/resignation': '/resignation',
  '/helpdesk': '/helpdesk',
  '/helpdesk/new': '/helpdesk/new',
  '/helpdesk/tickets': '/helpdesk/tickets',
  '/helpdesk/queue': '/helpdesk/queue',
  '/helpdesk/all': '/helpdesk/all',
  '/org/dashboard': '/',
  '/org/employees': '/admin/employees',
  '/org/attendance': '/admin/attendance',
  '/org/leave': '/leave/approvals',
  '/org/finance': '/admin/payroll-runs',
  '/org/claims': '/admin/claims',
  '/org/tours': '/admin/tours',
  '/org/projects': '/admin/projects',
  '/org/tasks': '/admin/tasks',
  '/org/team': '/team',
  '/org/recruitment': '/admin/recruitment',
  '/org/configuration': '/admin/configuration',
  '/org/asset-rollup': '/admin/asset-rollup',
  '/org/masters': '/admin/masters',
  '/org/roles': '/admin/roles',
  '/org/users': '/admin/roles',
  '/org/settings': '/admin/settings',
  '/org/organisation-setup': '/admin/organisation',
  '/org/groups': '/admin/companies',
  '/org/grievances': '/admin/grievances',
  '/org/exits': '/admin/cases',
  '/org/timesheets': '/timesheets/approvals',
  '/org/holidays': '/admin/masters/holiday-calendars',
  '/org/recruitment/postings': '/admin/recruitment/postings',
  '/org/recruitment/candidates': '/admin/recruitment/candidates',
  '/org/recruitment/interviews': '/admin/recruitment',
  '/org/recruitment/offers': '/admin/recruitment',
  '/emp/reports': '/my-reports',
  '/emp/ytd': '/ytd',
  '/emp/it-statement': '/it-statement',
  '/emp/it-declaration': '/it-declaration',
  '/emp/tax': '/proof-of-investment',
  '/emp/reimbursements': '/my-claims',
  '/emp/loans': '/my-loans',
  '/emp/goals': '/my-goals',
  '/emp/tasks': '/my-tasks',
  '/emp/projects': '/my-projects',
  '/emp/assets': '/my-assets',
  '/emp/tours': '/my-tours',
  '/emp/appraisals': '/my-appraisals',
  '/emp/reviews': '/team-reviews',
  '/emp/training': '/my-training',
  '/helpdesk/catalog': '/helpdesk/catalog',
  '/helpdesk/settings': '/helpdesk/settings',
};

export function hrefForWeb(to) {
  if (!to) return null;
  const path = String(to).split('?')[0];
  const ticket = path.match(/^\/helpdesk\/tickets\/(.+)$/);
  if (ticket) return `/helpdesk/${encodeURIComponent(ticket[1])}`;
  const applicants = path.match(/^\/org\/recruitment\/candidates\/([^/]+)$/);
  if (applicants) return `/admin/recruitment/candidates/${applicants[1]}`;
  return SCREENS[path] ?? null;
}
