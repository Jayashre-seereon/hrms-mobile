/**
 * What the web's EmployeeDetail shows for one person: the server record (GET /employees/{id}) laid over the web's
 * profile store. Payroll, attendance, performance, training, assets and so on always come from that store, and a few
 * profile fields fall back to it when the server has no value — exactly as the web does.
 */
import { useQuery } from '@tanstack/react-query';
import { getEmployeeById } from '@/api/admin/employees';
import { getEmployeeProfile, useDirectory } from '@/web/features/employees/data/employee-directory';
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
  const p = getEmployeeProfile(employee.id);
  const ctc = merged.ctc !== undefined && merged.ctc !== '' ? Number(merged.ctc) : p.payroll.ctc;
  return {
    employee,
    merged,
    p,
    fullName: [merged.first_name, merged.last_name].filter(Boolean).join(' ') || merged.name || 'Employee',
    workEmail: merged.work_email || merged.email || '',
    phone: merged.phone || '',
    dept: merged.department || merged.dept || '—',
    role: merged.designation || merged.role || '—',
    branchName: merged.branch_name || merged.branch || '—',
    companyName: merged.company_name || '',
    status: merged.status || 'Active',
    grade: merged.grade || p.job.grade,
    wageType: merged.wage_type || p.job.wageType,
    ctcDisplay: inr(ctc),
    monthlyGrossDisplay: inr(Math.round(ctc / 12)),
    doj: merged.date_of_joining || p.job.dateOfJoining,
    probationMonths: merged.probation_months !== undefined ? merged.probation_months : p.job.probationMonths,
  };
}

/** Loads the server record (same cache as the profile screen) and re-reads the store when the directory changes. */
export function useEmployeeRecord(id) {
  useDirectory();
  const query = useQuery({
    queryKey: ['admin', 'employee', id],
    queryFn: () => getEmployeeById(String(id)),
    enabled: !!id,
  });
  return { query, record: query.data ? recordOf(id, query.data) : null };
}
