import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Text, View } from 'react-native';
import { getRole, listRoleAssignments, setRoleStatus } from '@/api/admin/roles';
import { actorName, deleteAndArchiveRole } from '@/features/roles/archive';
import { grantedActions, screenInfo } from '@/features/roles/rbac-modules';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Button, Card, ErrorText, Loading, Muted } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
/** Role detail: permissions per screen + users holding the role; edit, status and delete for admins. */
export default function RoleDetailScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const { isAdmin, me } = useAccess();
  const role = useQuery({ queryKey: ['admin', 'role', id], queryFn: () => getRole(String(id)), enabled: !!id });
  const assignments = useQuery({ queryKey: ['admin', 'role-assignments'], queryFn: () => listRoleAssignments() });
  const r = role.data ?? {};
  const perms =
    r.permissions && typeof r.permissions === 'object' && !Array.isArray(r.permissions) ? r.permissions : {};
  const users = (assignments.data ?? []).filter(
    (a) => String(a.role_id ?? a.role?.id ?? '') === String(id) || (r.name && a.role_name === r.name),
  );
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
    qc.invalidateQueries({ queryKey: ['admin', 'role-matrix'] });
  };
  const status = useMutation({
    mutationFn: () => setRoleStatus(String(id), r.status === 'Active' ? 'Draft' : 'Active'),
    onSuccess: () => {
      refresh();
      role.refetch();
    },
    onError: (err) => Alert.alert('Role', errorMessage(err, 'Could not change the status.')),
  });
  // Deleting archives the role (Roles & permissions → Archived roles can restore it), as on the web.
  const remove = useMutation({
    mutationFn: () => deleteAndArchiveRole(r, actorName(me)),
    onSuccess: () => {
      refresh();
      Alert.alert('Role', `Role "${r.name}" deleted. It is kept in Archived roles.`);
      router.back();
    },
    onError: (err) => Alert.alert('Role', errorMessage(err, 'Could not delete the role.')),
  });
  const confirmDelete = () => {
    if (users.length)
      return Alert.alert('Role', `This role is held by ${users.length} user(s). Reassign them first.`);
    Alert.alert('Delete role', `Delete "${r.name}"? It moves to Archived roles, where it can be restored.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate() },
    ]);
  };
  return (
    <Page
      onRefresh={() => {
        role.refetch();
        assignments.refetch();
      }}
      refreshing={role.isRefetching}>
      <Header title={r.name ? String(r.name) : 'Role'} />
      {role.isLoading ? (
        <Loading />
      ) : role.error ? (
        <ErrorText>{errorMessage(role.error, 'Could not load the role.')}</ErrorText>
      ) : (
        <>
          <Card style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', flexShrink: 1 }}>{r.name}</Text>
              <Badge label={r.status} />
            </View>
            {r.code ? <Muted>{r.code}</Muted> : null}
            {r.description ? <Text style={{ color: c.text }}>{r.description}</Text> : null}
            {r.is_admin_portal ? <Muted>Opens the admin portal after login.</Muted> : null}
          </Card>

          {isAdmin ? (
            <View style={{ gap: 8 }}>
              <Button
                title="Edit role"
                onPress={() => router.push(`/admin/roles/form?id=${encodeURIComponent(String(id))}`)}
              />
              {r.built_in ? (
                <Muted>Built-in roles cannot be renamed, deactivated or deleted.</Muted>
              ) : (
                <>
                  <Button
                    title={r.status === 'Active' ? 'Set to Draft' : 'Activate'}
                    variant="outline"
                    loading={status.isPending}
                    onPress={() => status.mutate()}
                  />
                  <Button
                    title="Delete role"
                    variant="danger"
                    loading={remove.isPending}
                    disabled={!assignments.isSuccess}
                    onPress={confirmDelete}
                  />
                </>
              )}
            </View>
          ) : null}

          <Text style={{ color: c.text, fontWeight: '600', fontSize: 16 }}>Permissions</Text>
          <Card style={{ gap: 0 }}>
            {Object.keys(perms).length === 0 ? (
              <Muted style={{ paddingVertical: 10 }}>No permissions mapped.</Muted>
            ) : (
              Object.entries(perms).map(([screen, p]) => {
                // Every granted action, whatever it is called (Create, Export, Approve, Bulk Upload…).
                const actions = grantedActions(p);
                const info = screenInfo(screen);
                return (
                  <View
                    key={screen}
                    style={{
                      gap: 6,
                      paddingVertical: 10,
                      borderBottomWidth: 0.5,
                      borderBottomColor: c.border,
                    }}>
                    <View style={{ gap: 2 }}>
                      <Text style={{ color: c.text }}>{info ? info.name : screen}</Text>
                      <Muted style={{ fontSize: 12 }}>{info ? `${info.module} · ${screen}` : screen}</Muted>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                      {actions.length ? (
                        actions.map((a) => <Badge key={a} label={a} tone="primary" />)
                      ) : (
                        <Muted>No access</Muted>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </Card>

          <Text style={{ color: c.text, fontWeight: '600', fontSize: 16 }}>Assigned users</Text>
          <Card style={{ gap: 8 }}>
            {assignments.isLoading ? (
              <Loading />
            ) : assignments.error ? (
              <ErrorText>{errorMessage(assignments.error, 'Could not load users.')}</ErrorText>
            ) : users.length === 0 ? (
              <Muted>No users assigned to this role yet.</Muted>
            ) : (
              users.map((a, i) => (
                <View key={String(a.id ?? i)} style={{ gap: 2 }}>
                  <Text style={{ color: c.text, fontWeight: '500' }}>{a.employee_name ?? a.email ?? 'User'}</Text>
                  <Muted style={{ fontSize: 12 }}>
                    {[
                      a.employee_code,
                      a.email,
                      a.all_branches
                        ? 'All branches'
                        : Array.isArray(a.branch_names)
                          ? a.branch_names.join(', ')
                          : a.branch_names,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Muted>
                </View>
              ))
            )}
          </Card>

          {r.history?.length ? (
            <>
              <Text style={{ color: c.text, fontWeight: '600', fontSize: 16 }}>History</Text>
              <Card>
                {r.history.map((h, i) => (
                  <Muted key={i}>{[fmtDate(h.at), h.action].filter(Boolean).join(' · ')}</Muted>
                ))}
              </Card>
            </>
          ) : null}
        </>
      )}
    </Page>
  );
}
