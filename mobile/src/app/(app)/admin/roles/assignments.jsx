import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { listRoleAssignments, revokeAssignment } from '@/api/admin/roles';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Field, Muted } from '@/ui/components';
import { Fab, Header, ItemCard, QueryList } from '@/ui/kit';
import { useColors } from '@/ui/theme';
/** User role assignments (web UserAssignmentTab). Tap a person to change their branches. */
export default function RoleAssignmentsScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { isAdmin, isOrgMode } = useAccess();
  const canManage = isAdmin && !isOrgMode;
  const [search, setSearch] = useState('');
  const q = useQuery({ queryKey: ['admin', 'role-assignments'], queryFn: () => listRoleAssignments() });
  const revoke = useMutation({
    mutationFn: (a) => revokeAssignment(a.id),
    onError: (err) => Alert.alert('Revoke', errorMessage(err, 'Could not revoke the role.')),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'role-assignments'] });
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
    },
  });
  const term = search.trim().toLowerCase();
  const matches = (a) =>
    [a.employee_name, a.employee_code, a.email, a.role_name].filter(Boolean).join(' ').toLowerCase().includes(term);
  const list = { ...q, data: (q.data ?? []).filter((a) => !term || matches(a)) };
  const openAccess = (a) =>
    router.push({
      pathname: '/admin/roles/branch-access',
      params: { employeeId: a.employee_id, name: a.employee_name ?? '' },
    });
  return (
    <View style={{ flex: 1 }}>
      <Header title="User assignment" />
      <QueryList
        query={list}
        empty="No role assignments."
        header={
          <View style={{ gap: 12 }}>
            <CompanyScopeNotice />
            {isAdmin ? null : <Muted>Only the Super Admin and Company Admins can assign roles.</Muted>}
            <Field label="Search" value={search} onChangeText={setSearch} placeholder="Employee, code, email or role" />
          </View>
        }
        renderItem={(a) => (
          <ItemCard
            title={a.employee_name || a.email || 'User'}
            lines={[
              a.role_name,
              [a.employee_code, a.email].filter(Boolean).join(' · '),
              a.all_branches ? 'All branches' : (a.branch_names ?? []).join(', '),
            ]}
            onPress={canManage && a.employee_id ? () => openAccess(a) : undefined}>
            {canManage ? (
              <Pressable
                hitSlop={8}
                disabled={revoke.isPending}
                style={{ alignSelf: 'flex-end' }}
                onPress={() =>
                  Alert.alert('Revoke role', `Revoke "${a.role_name}" from ${a.employee_name}?`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Revoke', style: 'destructive', onPress: () => revoke.mutate(a) },
                  ])
                }>
                <Text style={{ color: c.danger, fontWeight: '600' }}>Revoke</Text>
              </Pressable>
            ) : null}
          </ItemCard>
        )}
      />
      {canManage ? <Fab onPress={() => router.push('/admin/roles/assign')} /> : null}
    </View>
  );
}
