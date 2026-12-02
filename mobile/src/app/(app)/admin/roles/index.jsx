import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { listRoles, setRoleStatus } from '@/api/admin/roles';
import { useOrgPage } from '@/features/ops/access';
import { Notice } from '@/features/ops/Gate';
import { actorName, deleteAndArchiveRole, roleHolders } from '@/features/roles/archive';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card } from '@/ui/components';
import { RowActions } from '@/ui/RowActions';
// import { SectionLinks } from '@/ui/SectionLinks'; // used only by the hidden Role delegation link
import { Badge, Fab, Header, ItemCard, MenuRow, QueryList } from '@/ui/kit';
/** Roles & permissions hub (web RolesHubWorkspace). Only Super / Company Admins may change roles (backend rule). */
export default function RolesScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { isAdmin, isOrgMode, me } = useAccess();
  const canManage = isAdmin && !isOrgMode;
  // Web tabs "Temporary Access" and "Substitute Management".
  const rolesPage = useOrgPage('/org/roles');
  const q = useQuery({ queryKey: ['admin', 'roles'], queryFn: listRoles, enabled: isAdmin || rolesPage.allowed });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
    qc.invalidateQueries({ queryKey: ['admin', 'role'] });
    qc.invalidateQueries({ queryKey: ['admin', 'role-matrix'] });
  };
  const status = useMutation({
    mutationFn: (r) => setRoleStatus(String(r.id), r.status === 'Active' ? 'Draft' : 'Active'),
    onSuccess: (_, r) => {
      refresh();
      Alert.alert('Role', `Role "${r.name}" set to ${r.status === 'Active' ? 'Draft' : 'Active'}`);
    },
    onError: (err) => Alert.alert('Role', errorMessage(err, 'Could not change the status.')),
  });
  // Deleting archives the role, as on the web: Archived roles can restore it.
  const remove = useMutation({
    mutationFn: (r) => deleteAndArchiveRole(r, actorName(me)),
    onSuccess: (_, r) => {
      refresh();
      Alert.alert('Role', `Role "${r.name}" deleted successfully`);
    },
    onError: (err) => Alert.alert('Role', errorMessage(err, 'Could not delete the role.')),
  });
  const confirmDelete = (r) => {
    const holders = roleHolders(r);
    if (holders > 0) return Alert.alert('Role', `Cannot delete role: granted to ${holders} user(s). Reassign them first.`);
    Alert.alert('Delete role', `Are you sure you want to delete role "${r.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(r) },
    ]);
  };
  const busy = (r) => (status.isPending && status.variables?.id === r.id) || (remove.isPending && remove.variables?.id === r.id);
  // Web OrgShell: a role the page is not open to (canOpen / screen grants) gets "Access restricted".
  if (!isAdmin && !rolesPage.allowed)
    return (
      <Notice
        title="Roles & permissions"
        heading="Access restricted"
        text={`Your ${rolesPage.user.role} role does not include this screen.`}
      />
    );
  return (
    <View style={{ flex: 1 }}>
      <Header title="Roles & permissions" />
      <QueryList
        query={q}
        fab={canManage}
        empty="No roles found."
        header={
          <View style={{ gap: 12 }}>
            <CompanyScopeNotice />
            {/* HIDDEN on request (2026-12-02): the web does not link Role delegation (its sidebar entry is commented
                out and Roles & Permissions has no link to it). The /admin/delegations screens are kept.
            <SectionLinks
              links={[{ icon: 'swap-horizontal-outline', label: 'Role delegation', href: '/admin/delegations' }]}
            /> */}
            <Card style={{ gap: 0, paddingVertical: 0 }}>
              <MenuRow
                icon="grid-outline"
                label="Permission matrix"
                hint="Compare roles screen by screen"
                onPress={() => router.push('/admin/roles/matrix')}
              />
              <MenuRow
                icon="people-outline"
                label="User assignment"
                hint="Who holds which role"
                onPress={() => router.push('/admin/roles/assignments')}
              />
              {canManage ? (
                <MenuRow
                  icon="git-branch-outline"
                  label="Branch access"
                  hint="A user's roles in each branch"
                  onPress={() => router.push('/admin/roles/branch-access')}
                />
              ) : null}
              {rolesPage.allowed ? (
                <>
                  <MenuRow
                    icon="key-outline"
                    label="Temporary Access"
                    hint="Time-boxed permissions that expire automatically"
                    onPress={() => router.push('/admin/roles/temporary-access')}
                  />
                  <MenuRow
                    icon="person-add-outline"
                    label="Substitute Management"
                    hint="Cover for a manager who is away"
                    onPress={() => router.push('/admin/roles/substitutes')}
                  />
                </>
              ) : null}
              {/* HIDDEN on request (2026-12-02): the web keeps deleted roles in its archive, but its Archive page is not
                  linked (sidebar entry commented out). The /admin/roles/archive screen is kept.
              {canManage ? (
                <MenuRow
                  icon="archive-outline"
                  label="Archived roles"
                  hint="Deleted roles: restore them"
                  onPress={() => router.push('/admin/roles/archive')}
                />
              ) : null} */}
            </Card>
          </View>
        }
        renderItem={(r) => {
          const builtIn = Boolean(r.built_in || r.builtIn);
          const holders = roleHolders(r);
          const open = () => router.push(`/admin/roles/${encodeURIComponent(String(r.id))}`);
          return (
            <ItemCard
              title={r.name ?? r.code ?? 'Role'}
              badge={<Badge label={r.status} />}
              lines={[
                [r.code, builtIn ? 'Built-in' : 'Custom', r.is_admin_portal ? 'Admin portal' : null]
                  .filter(Boolean)
                  .join(' · '),
                r.description,
                `${holders ?? 0} users · ${r.screens ?? 0} screens`,
              ]}
              onPress={open}>
              <RowActions
                name={r.name ?? 'role'}
                onView={open}
                onEdit={
                  canManage ? () => router.push(`/admin/roles/form?id=${encodeURIComponent(String(r.id))}`) : undefined
                }
                extra={
                  canManage
                    ? [
                        {
                          icon: 'power-outline',
                          label: r.status === 'Active' ? `Set ${r.name} to Draft` : `Activate ${r.name}`,
                          busy: status.isPending && status.variables?.id === r.id,
                          disabled: busy(r),
                          onPress: () => status.mutate(r),
                        },
                      ]
                    : []
                }
                onDelete={canManage && !builtIn ? () => confirmDelete(r) : undefined}
                deleting={remove.isPending && remove.variables?.id === r.id}
                deleteDisabled={busy(r) || holders > 0}
              />
            </ItemCard>
          );
        }}
      />
      {canManage ? <Fab onPress={() => router.push('/admin/roles/form')} /> : null}
    </View>
  );
}
