/** Server data behind the Employees list (web: EmployeesView, tab "All"). Nothing here comes from the sample stores. */
import { useQuery } from '@tanstack/react-query';
import { personName } from '@/api/admin/common';
import { getEmployees, getOrganisation } from '@/api/admin/employees';
import { useScope } from '@/lib/access';
import { useSession } from '@/store/session';
import { companyBranding } from '@/ui/brand';

export const STATUSES = ['Active', 'On Leave', 'Notice', 'Inactive', 'Suspended'];

export const officeOf = (e) => e.branch_name || e.branch || '';
export const statusOf = (e) => e.status || (e.is_active === false ? 'Inactive' : 'Active');

/** Every employee matching the search and status (GET /employees, 100 a page). */
export async function fetchAllEmployees({ search = '', status = 'all' } = {}) {
  const items = [];
  let total = null;
  for (let page = 1; page <= 500; page += 1) {
    const res = await getEmployees({ page, limit: 100, search, status: status === 'all' ? '' : status });
    items.push(...res.items);
    total = res.total ?? total;
    if (res.items.length < 100 || (total != null && items.length >= total)) break;
  }
  return { items, total: total ?? items.length };
}

/** The whole result for a search + status; with the defaults it is the full roster. */
export function useAllEmployees({ search = '', status = 'all', enabled = true } = {}) {
  return useQuery({
    queryKey: ['admin', 'employees', { search, status }],
    queryFn: () => fetchAllEmployees({ search, status }),
    enabled,
  });
}

/**
 * Designation / Office filters. They are applied here: GET /employees has no designation parameter and takes a
 * branch id, not the office name the list shows.
 */
export const matchesPlacement = (e, { designation, office }) =>
  (designation === 'all' || e.designation === designation) && (office === 'all' || officeOf(e) === office);

export const distinct = (items, pick) =>
  Array.from(new Set(items.map(pick).filter(Boolean))).sort((a, b) => String(a).localeCompare(String(b)));

export const EXPORT_COLUMNS = ['Emp ID', 'Name', 'Email', 'Phone', 'Department', 'Designation', 'Office', 'Status'];

export const exportRow = (e) => [
  e.employee_code ?? e.id,
  personName(e),
  e.work_email ?? e.email ?? '',
  e.phone ?? '',
  e.department ?? '',
  e.designation ?? '',
  officeOf(e),
  statusOf(e),
];

/** Company in view: the picked one (Super Admin), else the signed-in user's company, else the organisation. */
export function useCompanyName() {
  const me = useSession((s) => s.me);
  const scope = useScope();
  const own = scope.isSuperAdmin ? (scope.companyId ? scope.companyName : '') : companyBranding(me).name;
  const organisation = useQuery({
    queryKey: ['admin', 'organisation-name'],
    queryFn: () => getOrganisation().catch(() => ({})),
    enabled: !own,
  });
  const o = organisation.data ?? {};
  return own || o.name || o.organisation_name || o.organization_name || o.legal_name || 'Organization';
}
