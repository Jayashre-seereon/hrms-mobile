import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { deleteBranch, listBranches, resetBranchAdminPassword } from '@/api/admin/masters-extra';
import { BranchAdminModal } from '@/features/masters/BranchAdminModal';
import { IssuedAdminModal } from '@/features/masters/IssuedAdminModal';
import { useBranchCompanies } from '@/features/masters/useBranchCompanies';
import { RecordSheet } from '@/features/masters-web/parts';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Muted } from '@/ui/components';
import { Badge, Fab, Header, ItemCard, QueryList, Select } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
import { useColors } from '@/ui/theme';
/** Branches (web: Organisation → Companies & branches, TenantStructure.jsx). */
export default function BranchesScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { can, isAdmin } = useAccess();
  const canManage = isAdmin || can('organization.edit');
  const canDelete = isAdmin || can('organization.delete');
  const [companyId, setCompanyId] = useState('');
  const [issued, setIssued] = useState(null);
  const [adminFor, setAdminFor] = useState(null);
  const [viewId, setViewId] = useState(null);
  const companies = useBranchCompanies();
  const q = useQuery({ queryKey: ['admin', 'masters', 'branches'], queryFn: () => listBranches() });
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'masters', 'branches'] });
  const companyName = (id) => companies.data?.find((co) => co.id === id)?.name ?? '';
  const filtered = { ...q, data: (q.data ?? []).filter((b) => !companyId || b.companyId === companyId) };
  const remove = useMutation({
    mutationFn: (b) => deleteBranch(b.id),
    onSuccess: (_d, b) => {
      refresh();
      Alert.alert('Branch', `Branch "${b.name}" deleted successfully`);
    },
    onError: (err) => Alert.alert('Delete', errorMessage(err, 'Failed to delete branch')),
  });
  const reset = useMutation({
    mutationFn: (b) => resetBranchAdminPassword(b.id, b.name),
    onSuccess: setIssued,
    onError: (err) => Alert.alert('Reset password', errorMessage(err, 'Could not reset the admin password')),
  });
  const edit = (b) => router.push(`/admin/masters/branches/form?id=${encodeURIComponent(b.id)}`);
  const askReset = (b) =>
    Alert.alert('Reset password', `Issue a new temporary password for the ${b.name} admin?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', onPress: () => reset.mutate(b) },
    ]);
  const askDelete = (b) =>
    Alert.alert('Delete branch', `Delete branch "${b.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(b) },
    ]);
  const view = (q.data ?? []).find((b) => b.id === viewId);
  return (
    <View style={{ flex: 1 }}>
      <Header title="Branches" />
      <QueryList
        fab={canManage}
        query={filtered}
        empty="No branches yet."
        header={
          <View style={{ gap: 10, marginBottom: 4 }}>
            <ListToolbar
              icon="git-branch-outline"
              label="Branches"
              total={q.data ? filtered.data.length : undefined}
            />
            {(companies.data?.length ?? 0) > 1 ? (
              <Select
                label="Company"
                value={companyId}
                options={[
                  { label: 'All companies', value: '' },
                  ...(companies.data ?? []).map((co) => ({ label: co.name, value: co.id })),
                ]}
                onChange={setCompanyId}
              />
            ) : null}
          </View>
        }
        renderItem={(b) => (
          <ItemCard
            title={b.name}
            badge={<Badge label={b.status} />}
            lines={[
              [b.code, b.isHq ? 'Headquarters' : null].filter(Boolean).join(' · '),
              companyName(b.companyId) || null,
              [b.city, b.state, b.pincode].filter(Boolean).join(', ') || null,
              b.head ? `Head: ${b.head}` : null,
              `${b.employeesCount} employee${b.employeesCount === 1 ? '' : 's'}`,
            ]}
            onPress={() => setViewId(b.id)}>
            <RowActions
              name={b.name}
              onView={() => setViewId(b.id)}
              onEdit={canManage ? () => edit(b) : undefined}
              extra={
                canManage
                  ? [
                      {
                        icon: 'shield-checkmark-outline',
                        label: `Branch admin of ${b.name}`,
                        onPress: () => setAdminFor(b),
                      },
                      {
                        icon: 'key-outline',
                        label: `Reset admin password of ${b.name}`,
                        busy: reset.isPending && reset.variables === b,
                        onPress: () => askReset(b),
                      },
                    ]
                  : []
              }
              onDelete={canDelete ? () => askDelete(b) : undefined}
              deleting={remove.isPending && remove.variables === b}
            />
          </ItemCard>
        )}
      />
      {canManage ? <Fab label="Add branch" onPress={() => router.push('/admin/masters/branches/form')} /> : null}
      {view ? (
        <RecordSheet
          visible
          title="Branch Details"
          subtitle={view.name}
          badges={<Badge label={view.status} />}
          onClose={() => setViewId(null)}
          action={canManage ? 'Edit' : undefined}
          onAction={() => {
            setViewId(null);
            edit(view);
          }}
          sections={[
            {
              items: [
                ['Branch Code', view.code],
                ['Company', companyName(view.companyId)],
                ['Branch Head / Lead', view.head],
                ['Street Address', view.address],
                ['City', view.city],
                ['State', view.state],
                ['PIN Code', view.pincode],
                ['Headquarters', view.isHq],
                ['Employees', view.employeesCount],
              ],
            },
          ]}
        />
      ) : null}

      <BranchAdminModal
        branch={adminFor}
        onClose={() => setAdminFor(null)}
        onDone={(res) => {
          setAdminFor(null);
          setIssued(res);
        }}
      />
      <IssuedAdminModal issued={issued} onClose={() => setIssued(null)} />
      {reset.isPending ? <Muted style={{ textAlign: 'center', padding: 8, color: c.muted }}>Resetting…</Muted> : null}
    </View>
  );
}
