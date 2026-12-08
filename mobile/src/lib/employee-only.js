/**
 * The mobile app is for employees only (client decision, 2026-12-05): admins and HR work in the web portal, and an
 * account without an employee record cannot sign in here.
 */

/** The account is linked to an employee record (GET /me answers `employee_id`, empty for admin-only accounts). */
export const hasEmployeeProfile = (me) => Boolean(me?.employee_id ?? me?.employee?.id ?? me?.user?.employee_id);

export const EMPLOYEE_ONLY_MESSAGE =
  'This app is for employees. Your account is not linked to an employee record, so please use the web portal. ' +
  'If you are an employee, ask HR to link your account to your employee profile.';
