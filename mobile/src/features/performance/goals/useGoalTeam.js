import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { findEmployee } from '@/web/features/employees/data/employee-directory';
import { directReports, useManagerMap } from '@/web/features/organization/data/manager-data';
import { useGoals } from '@/web/features/performance/data/goals-data';

/** What My Goals shows: my goals, my entity's organisational goals and my direct reports' goals. */
export function useGoalTeam() {
  const me = useCurrentEmployee();
  const user = useCurrentUser();
  const map = useManagerMap();
  const all = useGoals();
  const myOrg = findEmployee(me.id)?.orgId ?? user.orgId;
  // Organisation-wide goals of *my* entity only.
  const goals = all.filter(
    (g) => g.ownerId === me.id || (g.level === 'Organizational' && (findEmployee(g.ownerId)?.orgId ?? myOrg) === myOrg),
  );
  const reports = directReports(map, me.id);
  const teamIds = new Set(reports.map((r) => r.id));
  const teamGoals = all.filter((g) => teamIds.has(g.ownerId));
  const isPeopleOffice = ['HR', 'CHRO', 'Admin', 'SuperAdmin'].includes(user.role);
  // A Manager / HOD with nobody reporting to them may not assign goals.
  const canAssign = teamIds.size > 0 || isPeopleOffice;
  return { me, user, all, goals, reports, teamIds, teamGoals, isPeopleOffice, canAssign };
}
