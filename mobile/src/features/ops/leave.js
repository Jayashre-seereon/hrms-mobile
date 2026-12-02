/** Rows of the web LeaveBalanceTab: the people in scope with their three main balances. */
import { useMemo } from 'react';
import { useTeamScope } from '@/web/features/attendance/data/attendance-live';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { leaveBalances, useLeaveApplications } from '@/web/features/leave/data/leave-engine';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';

export const BALANCE_TYPES = ['Casual Leave', 'Sick Leave', 'Earned Leave'];

/** Role permission screen of the Balance Leave tab (web LeaveView / LeaveBalanceTab): View opens it, Export the report. */
export const LEAVE_BALANCE_SCREEN = 'leave.leave.leave-balances';

/** Employees the signed-in person may see (current scope; a Manager / HOD only their team). */
export function useVisibleEmployees() {
  const inScope = useScopeMatch();
  const team = useTeamScope();
  const directory = useDirectory();
  return directory.filter((e) => inScope(e.orgId, null, e.branch) && (!team || team.has(e.id)));
}

function balancesOf(empId, apps) {
  const lines = leaveBalances(empId, apps);
  return Object.fromEntries(
    BALANCE_TYPES.map((t) => {
      const l = lines.find((x) => x.type === t);
      return [t, { used: (l?.used ?? 0) + (l?.pending ?? 0), total: l?.entitled ?? 0 }];
    }),
  );
}

export function useBalanceRows(query) {
  const people = useVisibleEmployees();
  const directory = useDirectory();
  const [apps] = useLeaveApplications();
  // Worked out once per change of the people or the applications, not on every keystroke of the search.
  const balances = useMemo(() => new Map(directory.map((e) => [e.id, balancesOf(e.id, apps)])), [directory, apps]);
  const needle = query.toLowerCase();
  return people
    .filter((e) => e.name.toLowerCase().includes(needle) || e.id.toLowerCase().includes(needle))
    .map((e) => ({
      empId: e.id,
      employee: e.name,
      designation: e.role,
      office: e.branch,
      balances: balances.get(e.id) ?? balancesOf(e.id, apps),
    }));
}

export const remainingOf = (row) =>
  BALANCE_TYPES.reduce((s, t) => s + (row.balances[t].total - row.balances[t].used), 0);
