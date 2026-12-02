/** Attendance patterns: the local copy and the "assigned" count of the web PatternsTab. */
import { useEffect } from 'react';
import { savePattern, useWorkConfigs, workConfigOf } from '@/web/features/attendance/data/attendance-pattern';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';

/** The shape the web keeps in its pattern store. */
const stored = (p) => ({
  id: p.id,
  name: p.name,
  workingDays: p.workingDays,
  paidLeaveDays: p.paidLeaveDays,
  lopEnabled: p.lopEnabled,
  weeklyOffs: p.weeklyOffs,
  description: p.description,
  status: p.status,
});

/** Server patterns are also written into the local store, so assignments and payroll keep resolving them. */
export function useStoredPatterns(patterns) {
  useEffect(() => {
    patterns?.forEach((p) => savePattern(stored(p)));
  }, [patterns]);
}

/** Employees in the company scope, and how many of them work on a pattern. */
export function usePatternUsage() {
  useWorkConfigs();
  const inScope = useScopeMatch();
  const employees = useDirectory().filter((e) => inScope(e.orgId, null, e.branch));
  return { employees, usageOf: (id) => employees.filter((e) => workConfigOf(e.id).patternId === id).length };
}
