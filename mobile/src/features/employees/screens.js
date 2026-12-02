/**
 * Employees page screens of the role permission matrix (web EmployeesView: one tab per
 * "employee.employee-management.<screen>" screen; catalog src/web/features/auth/data/rbac.js).
 */
export const employeeScreen = (key) => `employee.employee-management.${key}`;

export const ALL_EMPLOYEES = employeeScreen('all-employees');
export const PROMOTIONS = employeeScreen('employee-promotions');
export const TRANSFERS = employeeScreen('employee-transfers');
export const COMPLAINTS = employeeScreen('employee-complaints');
export const REFERRALS = employeeScreen('employee-referrals');
export const INSURANCE = employeeScreen('employee-insurance');

/**
 * Lifecycle registers (/admin/cases/<type>) → their screen, the action that opens a new case and the action that
 * decides one (web tabs: New / Open needs Create, decisions need Approve; warnings are escalated / closed with Edit).
 * A retirement is "processed" (gratuity, re-engagement), which the web gates with Approve, and the catalog has no
 * Create on that screen.
 */
export const CASE_SCREENS = {
  transfers: { screen: TRANSFERS, create: 'Create', decide: 'Approve' },
  resignations: { screen: employeeScreen('employee-resignations'), create: 'Create', decide: 'Approve' },
  terminations: { screen: employeeScreen('employee-terminations'), create: 'Create', decide: 'Approve' },
  warnings: { screen: employeeScreen('employee-warnings'), create: 'Create', decide: 'Edit' },
  insurance: { screen: INSURANCE, create: 'Create', decide: 'Approve' },
  retirements: { screen: employeeScreen('employee-retirement'), create: 'Approve', decide: 'Approve' },
};

/** `{ view, create, decide }` for one lifecycle register; all false for an unknown type. */
export function caseAccess(canScreen, type) {
  const s = CASE_SCREENS[String(type)];
  if (!s) return { view: false, create: false, decide: false };
  return {
    view: canScreen(s.screen, 'View'),
    create: canScreen(s.screen, s.create),
    decide: canScreen(s.screen, s.decide),
  };
}
