import { assignRole, revokeAssignment } from '@/api/admin/roles';
import { errorMessage } from '@/lib/api';
/** A role's reach for one user: { mode: 'none' | 'all' | 'some', ids: branch ids }. */
export function reachOf(assignment) {
  if (!assignment) return { mode: 'none', ids: [] };
  return assignment.all_branches ? { mode: 'all', ids: [] } : { mode: 'some', ids: assignment.branch_ids ?? [] };
}
export const sameReach = (a, b) =>
  a.mode === b.mode && (a.mode !== 'some' || [...a.ids].sort().join() === [...b.ids].sort().join());
/** True when `after` covers everything `before` did, so it can be granted on top without revoking. */
const widens = (before, after) =>
  before.mode === 'none' ||
  (before.mode === 'some' && (after.mode === 'all' || before.ids.every((id) => after.ids.includes(id))));
/**
 * Saves one role's change through the assignment endpoints. PUT /roles/branch-access is not used: it deletes every
 * assignment the user has and re-creates them without the company, so a role not shown on screen would be lost.
 * Widening only adds. Narrowing has to revoke and grant again; if that grant fails, the old reach is restored.
 */
export async function applyReach({ assignment, roleId, before, after, base }) {
  const grant = (r) => assignRole({ ...base, role_id: roleId, branch_ids: r.mode === 'all' ? [] : r.ids });
  if (after.mode === 'none') return revokeAssignment(assignment.id);
  if (widens(before, after)) return grant(after);
  await revokeAssignment(assignment.id);
  try {
    return await grant(after);
  } catch (err) {
    try {
      await grant(before);
    } catch {
      throw new Error(
        `${errorMessage(err)} The previous access could not be restored: assign the role again from User assignment.`,
      );
    }
    throw err;
  }
}
