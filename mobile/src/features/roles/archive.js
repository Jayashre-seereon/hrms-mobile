/**
 * Deleting a role archives it and the archive can restore it (web RolesHubWorkspace handleDeleteRole + ArchiveView
 * restoreToOrigin). Like the web, the archive is kept on the device (synced web archive-data store).
 */
import { createRole, deleteRole, getRole } from '@/api/admin/roles';
import { archiveRecord } from '@/web/features/administration/data/archive-data';
import { roleScreens } from '@/web/features/auth/data/rbac-store';
import { RBAC_MODULES } from './rbac-modules';

export const ROLE_ARCHIVE_MODULE = 'Roles & Permissions';

/** Name of the signed-in person for the archive's "Deleted by …" reason. */
export function actorName(me) {
  const u = me?.user ?? me;
  return u?.full_name || u?.name || u?.email || 'Admin';
}

/** Users holding the role (list rows carry `users`; details may carry the assigned-users map instead). */
export function roleHolders(r) {
  const assigned = r?.assigned_users ?? r?.assignedUsers ?? {};
  return r?.users ?? Object.values(assigned).filter((b) => b?.length).length;
}

/** Deletes the role on the server, then keeps its full detail in the archive so it can be restored. */
export async function deleteAndArchiveRole(role, byName) {
  const detail = await getRole(String(role.id)).catch(() => role);
  await deleteRole(String(role.id));
  archiveRecord({
    module: ROLE_ARCHIVE_MODULE,
    recordId: detail.id,
    title: detail.name,
    summary: `${roleScreens(detail).length} screens · no users`,
    reason: `Deleted by ${byName}`,
    payload: detail,
  });
  return detail;
}

/** Creates the archived role again (POST /roles) with the payload the web restore sends. */
export function restoreArchivedRole(rec) {
  const role = rec.payload;
  const companyId = role.company_id ?? role.companyId;
  return createRole({
    name: role.name,
    code: role.code ?? role.name?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_'),
    description: role.description ?? '',
    permissions: role.permissions ?? {},
    screen_catalog: RBAC_MODULES,
    status: role.status ?? 'Active',
    is_admin_portal: Boolean(role.is_admin_portal ?? role.isAdminPortal),
    ...(companyId ? { company_id: companyId } : {}),
  });
}
