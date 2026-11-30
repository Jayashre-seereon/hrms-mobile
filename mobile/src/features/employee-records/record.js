/**
 * What the web's EmployeeDetail shows for one person, from the server record (GET /employees/{id}) only.
 *
 * Deliberately unlike the web: it fills missing details (PAN, Aadhaar, date of birth, salary, attendance, ratings …)
 * with generated sample values. Those would read as this employee's real records, so mobile shows "—" instead.
 */
import { useQuery } from '@tanstack/react-query';
import { getEmployeeById } from '@/api/admin/employees';
import { inr } from '@/web/features/finance/data/finance-data';

/** The web tab bar of an employee record. "profile" is the /admin/employees/[id] screen itself. */
export const RECORD_TABS = [
  { value: 'profile', label: 'Profile' },
  { value: 'job', label: 'Job & Org' },
  { value: 'hierarchy', label: 'Visual Hierarchy' },
  { value: 'payroll', label: 'Payroll' },
  { value: 'attendance', label: 'Attendance & Leave' },
  { value: 'performance', label: 'Performance' },
  { value: 'training', label: 'Training' },
  { value: 'documents', label: 'Documents & Assets' },
  { value: 'cases', label: 'Cases & Letters' },
  { value: 'timeline', label: 'Timeline' },
];

/** The row the web's Employees list hands to the record (EmployeesView fetchBackendEmployees mapping). */
const listRow = (e, id) => ({
  ...e,
  id: e.id ?? String(id),
  name: [e.first_name, e.last_name].filter(Boolean).join(' ') || e.name || e.work_email,
  email: e.work_email || e.email,
  phone: e.phone || '—',
  dept: e.department || e.department_id || '—',
  role: e.designation || e.role || '—',
  branch: e.branch_name || e.branch || '—',
  status: e.status || (e.is_active ? 'Active' : 'Inactive'),
});

export function recordOf(id, data = {}) {
  const employee = listRow(data, id);
  const merged = { ...employee, ...data };
  const ctc = merged.ctc !== undefined && merged.ctc !== null && merged.ctc !== '' ? Number(merged.ctc) : null;
  return {
    employee,
    merged,
    fullName: [merged.first_name, merged.last_name].filter(Boolean).join(' ') || merged.name || 'Employee',
    workEmail: merged.work_email || merged.email || '',
    phone: merged.phone || '',
    dept: merged.department || merged.dept || '—',
    role: merged.designation || merged.role || '—',
    branchName: merged.branch_name || merged.branch || '—',
    companyName: merged.company_name || '',
    status: merged.status || 'Active',
    grade: merged.grade || '',
    wageType: merged.wage_type || '',
    ctcDisplay: ctc == null ? '—' : inr(ctc),
    monthlyGrossDisplay: ctc == null ? '—' : inr(Math.round(ctc / 12)),
    doj: merged.date_of_joining || null,
    probationMonths: merged.probation_months,
  };
}

/** Loads the server record (same cache as the profile screen). */
export function useEmployeeRecord(id) {
  const query = useQuery({
    queryKey: ['admin', 'employee', id],
    queryFn: () => getEmployeeById(String(id)),
    enabled: !!id,
  });
  return { query, record: query.data ? recordOf(id, query.data) : null };
}
