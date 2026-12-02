import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { listBranches } from '@/api/admin/masters-extra';
import { assignRole, listRoles } from '@/api/admin/roles';
import { parseApiError } from '@/api/profile';
import { errorMessage } from '@/lib/api';
import { useScope } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Card, ErrorText, Loading, Muted } from '@/ui/components';
import { EmployeePicker } from '@/ui/EmployeePicker';
import { Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
/** Give an employee a role, for all branches or a chosen few. */
export default function AssignRoleScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { isSuperAdmin, companyId, needsCompany } = useScope();
  const roles = useQuery({ queryKey: ['admin', 'roles'], queryFn: listRoles });
  const branches = useQuery({
    queryKey: ['admin', 'role-branches', companyId],
    queryFn: () => listBranches(companyId),
    enabled: !needsCompany,
  });
  const [employee, setEmployee] = useState(null);
  const [roleId, setRoleId] = useState('');
  const [picked, setPicked] = useState([]);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const save = useMutation({
    mutationFn: () =>
      assignRole({
        employee_id: employee.id,
        role_id: roleId,
        branch_ids: picked, // empty = every branch
        ...(isSuperAdmin ? { company_id: companyId } : {}),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'role-assignments'] });
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
      router.back();
    },
    onError: (err) => {
      setErrors(parseApiError(err).fields);
      setError(errorMessage(err, 'Could not assign the role.'));
    },
  });
  // A Super Admin's list can hold every company's branches: keep the picked company's only.
  const options = (branches.data ?? []).filter((b) => !isSuperAdmin || !b.companyId || b.companyId === companyId);
  const roleOptions = (roles.data ?? [])
    .filter((r) => r.status === 'Active')
    .map((r) => ({ label: r.name, value: String(r.id) }));
  return (
    <Page>
      <Header title="Assign role" />
      <CompanyScopeNotice />
      <Card style={{ gap: 16 }}>
        <EmployeePicker label="Employee *" value={employee} onChange={setEmployee} error={errors.employee_id} />
        <Select
          label="Role *"
          value={roleId}
          onChange={setRoleId}
          options={roleOptions}
          error={errors.role_id ?? (roles.error ? errorMessage(roles.error, 'Could not load roles.') : undefined)}
        />
        <Text style={{ color: c.text, fontWeight: '600' }}>Branches</Text>
        <Muted>With no branch selected the role applies to all branches.</Muted>
        {branches.isLoading ? <Loading /> : null}
        {branches.error ? <ErrorText>{errorMessage(branches.error, 'Could not load branches.')}</ErrorText> : null}
        {options.map((b) => (
          <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: c.text, flexShrink: 1 }}>{b.name}</Text>
            <Switch
              value={picked.includes(b.id)}
              onValueChange={(on) => setPicked((p) => (on ? [...p, b.id] : p.filter((x) => x !== b.id)))}
            />
          </View>
        ))}
        <ErrorText>{error}</ErrorText>
        <Button
          title="Assign role"
          loading={save.isPending}
          disabled={!employee || !roleId || needsCompany}
          onPress={() => {
            setErrors({});
            setError('');
            save.mutate();
          }}
        />
      </Card>
    </Page>
  );
}
