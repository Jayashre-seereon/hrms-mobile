import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { listBranches } from '@/api/admin/masters-extra';
import { listRoleAssignments, listRoles } from '@/api/admin/roles';
import { applyReach, reachOf, sameReach } from '@/features/roles/branch-access';
import { errorMessage } from '@/lib/api';
import { useAccess, useScope } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Card, ErrorText, Loading, Muted } from '@/ui/components';
import { EmployeePicker } from '@/ui/EmployeePicker';
import { Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
function RoleCard({ role, branches, reach, onChange }) {
  const c = useColors();
  return (
    <Card style={{ gap: 12 }}>
      <Select
        label={role.name}
        value={reach.mode}
        onChange={(mode) => onChange({ mode, ids: mode === 'some' ? reach.ids : [] })}
        options={[
          { label: 'No access', value: 'none' },
          { label: 'All branches', value: 'all' },
          { label: 'Selected branches', value: 'some' },
        ]}
      />
      {role.status !== 'Active' ? <Muted>Draft role: access can only be removed.</Muted> : null}
      {reach.mode === 'some'
        ? branches.map((b) => (
            <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: c.text, flexShrink: 1 }}>{b.name}</Text>
              <Switch
                value={reach.ids.includes(b.id)}
                onValueChange={(on) =>
                  onChange({ mode: 'some', ids: on ? [...reach.ids, b.id] : reach.ids.filter((x) => x !== b.id) })
                }
              />
            </View>
          ))
        : null}
    </Card>
  );
}
/** Branch access of one user (web BranchAccessTab): which roles they hold in which branches. */
export default function BranchAccessScreen() {
  const qc = useQueryClient();
  const params = useLocalSearchParams();
  const { isAdmin } = useAccess();
  const { isSuperAdmin, companyId, needsCompany } = useScope();
  const [employee, setEmployee] = useState(
    params.employeeId ? { id: String(params.employeeId), name: String(params.name ?? '') } : null,
  );
  const [draft, setDraft] = useState({});
  const ready = isAdmin && !needsCompany;
  const roles = useQuery({ queryKey: ['admin', 'roles'], queryFn: listRoles, enabled: ready });
  const branches = useQuery({
    queryKey: ['admin', 'role-branches', companyId],
    queryFn: () => listBranches(companyId),
    enabled: ready,
  });
  const held = useQuery({
    queryKey: ['admin', 'role-assignments', 'employee', employee?.id],
    queryFn: () => listRoleAssignments({ employee_id: employee.id }),
    enabled: ready && !!employee,
    staleTime: 0,
  });
  const assignmentOf = (roleId) => (held.data ?? []).find((a) => String(a.role_id) === String(roleId));
  const shownRoles = (roles.data ?? []).filter((r) => r.status === 'Active' || assignmentOf(r.id));
  const shownBranches = (branches.data ?? []).filter((b) => !isSuperAdmin || !b.companyId || b.companyId === companyId);
  const changes = shownRoles
    .map((role) => ({
      role,
      roleId: String(role.id),
      assignment: assignmentOf(role.id),
      before: reachOf(assignmentOf(role.id)),
      after: draft[role.id],
    }))
    .filter((x) => x.after && !sameReach(x.before, x.after));
  const save = useMutation({
    mutationFn: async () => {
      // Checked before anything is sent, so a mistake never leaves half the changes applied.
      const empty = changes.find((x) => x.after.mode === 'some' && !x.after.ids.length);
      if (empty) throw new Error(`Select at least one branch for "${empty.role.name}", or choose No access.`);
      const inactive = changes.find((x) => x.role.status !== 'Active' && x.after.mode !== 'none');
      if (inactive) throw new Error(`"${inactive.role.name}" is a draft role: its access can only be removed.`);
      const base = { employee_id: employee.id, ...(isSuperAdmin ? { company_id: companyId } : {}) };
      const failed = [];
      for (const x of changes) {
        try {
          await applyReach({ ...x, base });
        } catch (err) {
          failed.push(`${x.role.name}: ${errorMessage(err)}`);
        }
      }
      await qc.invalidateQueries({ queryKey: ['admin', 'role-assignments'] });
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
      setDraft({});
      if (failed.length) throw new Error(failed.join('\n'));
    },
    onSuccess: () => Alert.alert('Branch access', 'Branch access updated.'),
    onError: (err) => Alert.alert('Branch access', errorMessage(err, 'Could not update branch access.')),
  });
  const error = roles.error ?? branches.error ?? held.error;
  const loading = roles.isLoading || branches.isLoading || held.isLoading;
  const loaded = employee && roles.data && branches.data && held.data && !error;
  return (
    <Page>
      <Header title="Branch access" />
      <CompanyScopeNotice />
      {!isAdmin ? <Muted>Only a Super Admin or Company Admin can change roles.</Muted> : null}
      {ready ? (
        <EmployeePicker
          label="User"
          value={employee}
          onChange={(e) => {
            setEmployee(e);
            setDraft({});
          }}
        />
      ) : null}
      {error ? <ErrorText>{errorMessage(error, 'Could not load branch access.')}</ErrorText> : null}
      {employee && loading ? <Loading /> : null}
      {loaded ? (
        <>
          {shownRoles.map((r) => (
            <RoleCard
              key={r.id}
              role={r}
              branches={shownBranches}
              reach={draft[r.id] ?? reachOf(assignmentOf(r.id))}
              onChange={(v) => setDraft((d) => ({ ...d, [r.id]: v }))}
            />
          ))}
          <Button
            title="Save access"
            onPress={() => save.mutate()}
            loading={save.isPending}
            disabled={!changes.length || held.isFetching}
          />
        </>
      ) : null}
    </Page>
  );
}
