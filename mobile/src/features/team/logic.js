/** Logic the web keeps inside TeamView and TeamReviewForm, ported as it is. */
import { useScopedEmployees } from '@/features/projects/logic';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { getEmployeeProfile } from '@/web/features/employees/data/employee-directory';
import { directReports, teamReviewStore, useManagerMap } from '@/web/features/organization/data/manager-data';
import { useGoals } from '@/web/features/performance/data/goals-data';
import { useTasks } from '@/web/features/projects/data/task-data';

export const TEAM_COLUMNS = [
  'Employee ID',
  'Name',
  'Designation',
  'Department',
  'Status',
  'Overall rating',
  'Latest review',
  'Open tasks',
];

/**
 * The team on screen. `requested` is the manager picked in "Viewing team of" (people-office roles only); everyone
 * else always sees their own team.
 */
export function useTeam(requested) {
  const me = useCurrentUser();
  const map = useManagerMap();
  const reviews = teamReviewStore.use();
  const tasks = useTasks();
  const goals = useGoals();
  // Employees of the active entity (all entities for a Super Admin in group view).
  const employees = useScopedEmployees();

  // HR / Admin / CXO people-office roles can inspect any manager's team; a manager only sees their own.
  const isOverseer = ['HR', 'Admin', 'SuperAdmin', 'CEO', 'CHRO'].includes(me.role);
  /** Managers in scope: everyone somebody in this entity reports to. */
  const scopedManagerIds = [...new Set(Object.values(map))].filter((id) => id && employees.some((e) => e.id === id));
  /** Administrators without an employee record oversee the first manager in scope. */
  const myEmpId = employees.some((e) => e.id === me.id) ? me.id : (scopedManagerIds[0] ?? 'SRN-0005');
  const managerIds = [...new Set([myEmpId, ...scopedManagerIds])].filter(Boolean);
  const picked = requested || myEmpId;
  const activeManager = isOverseer ? (managerIds.includes(picked) ? picked : (managerIds[0] ?? picked)) : myEmpId;
  const managerRecord = employees.find((e) => e.id === activeManager);

  const team = directReports(map, activeManager);
  const teamIds = team.map((t) => t.id);
  const teamReviews = reviews.filter((r) => teamIds.includes(r.empId) || r.managerId === activeManager);
  const teamTasks = tasks.filter((t) => t.assignees.some((a) => teamIds.includes(a)));
  const teamGoals = goals.filter((g) => teamIds.includes(g.ownerId));

  // Never offer the manager's own reporting chain (adding your own manager would create a reporting loop).
  const ancestors = new Set();
  let cur = map[activeManager];
  while (cur && !ancestors.has(cur)) {
    ancestors.add(cur);
    cur = map[cur];
  }
  const available = employees.filter(
    (e) => e.id !== activeManager && map[e.id] !== activeManager && !ancestors.has(e.id),
  );

  const teamRows = () =>
    team.map((t) => {
      const p = getEmployeeProfile(t.id);
      const last = teamReviews.find((r) => r.empId === t.id);
      return [
        t.id,
        t.name,
        t.role,
        t.dept,
        t.status,
        p.performance.overallRating,
        last?.rating || 'Not reviewed',
        String(teamTasks.filter((k) => k.assignees.includes(t.id)).length),
      ];
    });
  const nameIn = (id) => employees.find((e) => e.id === id)?.name ?? id;

  return {
    me,
    employees,
    isOverseer,
    myEmpId,
    managerIds,
    activeManager,
    managerRecord,
    team,
    teamIds,
    teamReviews,
    teamTasks,
    teamGoals,
    available,
    teamRows,
    nameIn,
  };
}

/* ---------------- Review scoring ---------------- */
export const ratingLabel = (n) =>
  ['', 'Below expectations', 'Partially meets', 'Meets', 'Exceeds', 'Outstanding'][n] ?? '';

export const bandFor = (s) =>
  s >= 4.5
    ? '5 — Outstanding'
    : s >= 3.75
      ? '4 — Exceeds'
      : s >= 2.75
        ? '3 — Meets'
        : s >= 1.75
          ? '2 — Partially Meets'
          : '1 — Below';

export function weightedScore(params, goals) {
  const pw = params.filter((p) => p.rating).reduce((s, p) => s + p.weight, 0);
  const ps = pw ? params.filter((p) => p.rating).reduce((s, p) => s + (p.rating ?? 0) * p.weight, 0) / pw : 0;
  const gw = goals.filter((g) => g.rating).reduce((s, g) => s + g.weight, 0);
  const gs = gw ? goals.filter((g) => g.rating).reduce((s, g) => s + (g.rating ?? 0) * g.weight, 0) / gw : 0;
  if (!pw && !gw) return null;
  if (!pw) return +gs.toFixed(2);
  if (!gw) return +ps.toFixed(2);
  return +(ps * 0.5 + gs * 0.5).toFixed(2);
}
