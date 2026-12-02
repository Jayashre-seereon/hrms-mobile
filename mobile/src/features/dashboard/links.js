/**
 * The web screens the company dashboard links to → the mobile route. `null` means the app has no such screen yet: the
 * card is then shown but cannot be opened. Fill in the route here when the screen is added.
 */
import { canOpen } from '@/web/features/auth/data/auth-session';

const ROUTES = {
  '/org/employees': '/admin/employees',
  '/org/attendance': '/admin/attendance',
  '/org/leave': '/leave/approvals',
  '/org/finance': '/admin/payroll-runs',
  '/org/claims': '/admin/claims',
  '/org/recruitment': '/admin/recruitment',
  '/org/exits': null,
  '/org/announcements': null,
  '/org/compliance': null,
  '/org/assets': null,
  '/org/infrastructure': null,
  '/helpdesk': '/helpdesk',
};

/** The mobile route for a web link, only when the role may open the web screen (web `canOpen`). */
export const dashboardLink = (role, webPath) => (canOpen(role, webPath) ? (ROUTES[webPath] ?? null) : null);
