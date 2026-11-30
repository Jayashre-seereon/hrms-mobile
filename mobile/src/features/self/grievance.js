/** Grievance rules of the web (exit/data/grievance-data.js) used by the employee screens. */

/** Committee and SLA per category. */
export const ROUTING = {
  'Harassment (POSH)': { committee: 'Internal Committee (POSH)', ackDays: 1, resolveDays: 90 },
  Discrimination: { committee: 'Ethics Committee', ackDays: 2, resolveDays: 30 },
  'Workplace safety': { committee: 'Safety Officer', ackDays: 1, resolveDays: 7 },
  'Payroll / salary dispute': { committee: 'Payroll & Finance', ackDays: 2, resolveDays: 10 },
  'Leave / attendance': { committee: 'HR Operations', ackDays: 2, resolveDays: 7 },
  'Manager behaviour': { committee: 'HR Head + Unit Head', ackDays: 2, resolveDays: 15 },
  Facilities: { committee: 'Admin & Facilities', ackDays: 2, resolveDays: 7 },
  'Policy violation': { committee: 'Ethics Committee', ackDays: 2, resolveDays: 30 },
  Other: { committee: 'HR Operations', ackDays: 3, resolveDays: 15 },
};

const today = () => new Date().toISOString().slice(0, 10);

export const isOverdue = (g) => {
  if (!g?.status) return false;
  const ack = g.ackDue || g.ack_due;
  const resolve = g.resolveDue || g.resolve_due;
  if (g.status === 'Submitted' && ack) return ack < today();
  if (['Acknowledged', 'Under investigation', 'Appealed'].includes(g.status) && resolve) return resolve < today();
  return false;
};

/** Days left of the 7-day confirmation window after a resolution. */
export function daysLeftToAppeal(resolvedOn) {
  if (!resolvedOn) return 0;
  const deadline = new Date(resolvedOn);
  deadline.setDate(deadline.getDate() + 7);
  return Math.max(0, Math.ceil((deadline - new Date()) / 86400000));
}
