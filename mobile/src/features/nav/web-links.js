/**
 * Web addresses in role grants → the matching mobile screen. An address with no mobile screen (the web's
 * organisation pages) gives null, so nothing opens a missing page.
 */
const SCREENS = {
  '/emp/dashboard': '/',
  '/emp/profile': '/profile',
  '/emp/attendance': '/attendance',
  '/emp/leave': '/leave',
  '/emp/payslips': '/payslips',
  '/emp/timesheets': '/timesheets',
  '/emp/holidays': '/holidays',
  '/emp/handbook': '/handbook',
  '/emp/notices': '/notices',
  '/emp/movements': '/movements',
  '/emp/warnings': '/warnings',
  '/emp/complaints': '/complaints',
  '/emp/referrals': '/referrals',
  '/emp/resignation': '/resignation',
  '/emp/resignation-approvals': '/resignation-approvals',
  '/emp/reports': '/my-reports',
  '/emp/ytd': '/ytd',
  '/emp/it-statement': '/it-statement',
  '/emp/it-declaration': '/it-declaration',
  '/emp/tax': '/proof-of-investment',
  '/emp/reimbursements': '/my-claims',
  '/emp/growth-reimbursements': '/reimbursements',
  '/emp/loans': '/my-loans',
  '/emp/goals': '/my-goals',
  '/emp/tasks': '/my-tasks',
  '/emp/projects': '/my-projects',
  '/emp/assets': '/my-assets',
  '/emp/tours': '/my-tours',
  '/emp/appraisals': '/my-appraisals',
  '/emp/reviews': '/team-reviews',
  '/emp/training': '/my-training',
  '/helpdesk': '/helpdesk',
  // Organisation pages a manager's role may grant that this app has.
  '/org/leave': '/leave/approvals',
  '/org/timesheets': '/timesheets/approvals',
  '/org/team': '/team',
  '/org/assets/assignments': '/my-assets/approvals',
  '/org/claims/requests': '/reimbursements/approvals',
};

export function hrefForWeb(to) {
  if (!to) return null;
  const path = String(to).split('?')[0];
  return SCREENS[path] ?? null;
}
