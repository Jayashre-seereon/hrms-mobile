import { Stack } from 'expo-router';
import { OrgModeGate, useOrgModeRedirect } from '@/features/nav/OrgModeGate';
import { ScreenBackdrop } from '@/ui/Backdrop';
import { CompanyBanner } from '@/ui/CompanyBanner';
import { isSampleScreen, SampleBanner } from '@/ui/SampleBanner';
import { SideMenu } from '@/ui/SideMenu';
import { useColors } from '@/ui/theme';

/** Known screen titles (shown at once, before the screen's own <Header> sets its title). */
const TITLES = {
  admin: 'Admin dashboard',
  'admin/org-dashboard': 'Organisation dashboard',
  'admin/org-reports': 'Reports & Analytics',
  'admin/companies': 'Companies',
  'admin/companies/form': 'Add New Company',
  'admin/companies/modules': 'Company modules',
  'admin/organisation': 'Organisation profile',
  'admin/masters': 'Master data',
  'admin/roles': 'Roles & permissions',
  'admin/employees': 'Employees',
  'admin/employees/new': 'New employee',
  'admin/employees/edit': 'Edit employee',
  'admin/employees/import': 'Import employees',
  'admin/employees/reporting': 'Reporting lines',
  'admin/masters/import': 'Import from Excel',
  'admin/masters/workday': 'Workday configuration',
  'admin/masters/about-company': 'About company',
  'admin/masters/policies': 'Policies & circulars',
  'admin/roles/form': 'Role',
  'admin/roles/matrix': 'Permission matrix',
  'admin/roles/archive': 'Archived roles',
  'admin/recruitment/postings': 'Job posts',
  'admin/recruitment/candidates/index': 'Candidates',
  'admin/recruitment/candidates/[jobId]': 'Job applicants',
  'admin/roles/assignments': 'User assignment',
  'admin/roles/assign': 'Assign role',
  'admin/roles/branch-access': 'Branch access',
  'admin/grievances/new': 'Log grievance',
  'admin/grievances/routing': 'Routing & SLA',
  'referrals/[id]': 'Referral',
  'admin/attendance': 'Employee attendance',
  'admin/attendance-reports': 'Attendance reports',
  'admin/attendance-locks': 'Payroll attendance lock',
  'admin/payroll-runs': 'Payroll runs',
  'admin/payroll/new-run': 'New payroll run',
  'admin/payroll/adjustments': 'Payroll adjustments',
  'admin/payroll/policy': 'Payroll policy',
  'admin/payroll/salary-components': 'Salary components',
  'admin/payroll/salary-preview': 'Salary preview',
  'admin/compliance': 'Compliance',
  'admin/cases': 'Lifecycle cases',
  'admin/delegations': 'Role delegation',
  'admin/settings': 'Settings',
  'admin/referrals': 'Referrals',
  'admin/grievances': 'Grievances',
  'company-picker': 'Select company',
  search: 'Search',
  'my-dashboard': 'My Self-Service',
  'leave/apply': 'Apply leave',
  'leave/approvals': 'Leave approvals',
  'timesheets/approvals': 'Timesheet approvals',
  'movements/manage': 'Promotions',
  'attendance/history': 'Attendance history',
  'attendance/punches': 'My punches',
};
/** Screens that draw the banner themselves, or are about choosing a company. */
const NO_BANNER = ['(tabs)', 'company-picker', 'admin/index', 'admin/org-dashboard', 'my-dashboard'];
const SEGMENT = { new: 'New', edit: 'Edit', form: 'Details', '[id]': 'Details', index: '' };
/** "admin/companies/index" → "Companies"; "[type]/[id]" → "Details" — never the raw file path. */
function titleOf(name) {
  const route = name.replace(/\/index$/, '');
  if (TITLES[route]) return TITLES[route];
  const parts = route.split('/').filter((x) => x && x !== 'index');
  const last = parts[parts.length - 1] ?? '';
  if (SEGMENT[last] !== undefined) return SEGMENT[last] || 'Details';
  if (/^\[.*\]$/.test(last)) return 'Details';
  return last.replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase());
}
/**
 * The tabs always lie underneath a screen, also when it is opened straight from its address or the app reloads on it:
 * the header then still has its back arrow, and "go back" has somewhere to go.
 */
export const unstable_settings = { anchor: '(tabs)' };

/**
 * Signed-in area: bottom tabs + every module screen pushed on top of them.
 * Module screens set their own title with <Stack.Screen options={{ title }} /> (see ui/components → Header).
 */
export default function AppLayout() {
  const c = useColors();
  useOrgModeRedirect();
  return (
    <>
      <Stack
        screenLayout={({ children, route }) => (
          <ScreenBackdrop>
            {NO_BANNER.includes(route.name) ? null : <CompanyBanner />}
            {isSampleScreen(route.name) ? <SampleBanner /> : null}
            <OrgModeGate route={route}>{children}</OrgModeGate>
          </ScreenBackdrop>
        )}
        screenOptions={({ route }) => ({
          title: titleOf(route.name),
          headerShown: true,
          headerStyle: { backgroundColor: c.card },
          headerTintColor: c.text,
          headerTitleStyle: { fontWeight: '600' },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: c.background },
        })}>
        {/* The title is what the back arrow is called (long-press menu, screen readers). */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
      </Stack>
      {/* Web-style sidebar, opened from the ☰ button or the Menu tab. */}
      <SideMenu />
    </>
  );
}
