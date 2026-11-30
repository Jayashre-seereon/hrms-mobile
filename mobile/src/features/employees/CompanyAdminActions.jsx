import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Text } from 'react-native';
import { personName } from '@/api/admin/common';
import { makeCompanyAdmin, removeCompanyAdmin } from '@/api/admin/companies';
import { errorMessage } from '@/lib/api';
import { useScope } from '@/lib/access';
import { useSession } from '@/store/session';
import { Button, Card, Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';

const MANAGERS = ['SUPER_ADMIN', 'SUPERADMIN', 'COMPANY_ADMIN'];

/**
 * "Make / Remove Company Admin" (web EmployeesView row menu + CompanyAdminDialog). Only a Super Admin and a Company
 * Admin see it; the server refuses removing yourself or the last Company Admin and explains why.
 */
export default function CompanyAdminActions({ employee }) {
  const c = useColors();
  const qc = useQueryClient();
  const me = useSession((s) => s.me);
  const role = String(me?.role ?? me?.user?.role ?? '').toUpperCase();
  const { companyId: scopeCompanyId } = useScope();
  // Company Admin: always their own company. Super Admin: the employee's company, else the picked one.
  const companyId =
    role === 'COMPANY_ADMIN'
      ? (me?.company_id ?? me?.user?.company_id)
      : (employee.company_id ?? scopeCompanyId);
  const myId = me?.id ?? me?.user?.id;
  const isSelf = !!myId && !!employee.user_id && String(employee.user_id) === String(myId);
  const name = personName(employee) || 'this employee';

  const change = useMutation({
    mutationFn: (mode) => (mode === 'make' ? makeCompanyAdmin : removeCompanyAdmin)(companyId, employee.id),
    onSuccess: (res, mode) => {
      qc.invalidateQueries({ queryKey: ['admin', 'employee'] });
      qc.invalidateQueries({ queryKey: ['admin', 'employees'] });
      Alert.alert(
        'Company Admin',
        res?.message || (mode === 'make' ? 'Company Admin set.' : 'Company Admin access removed.'),
      );
    },
    onError: (err) => Alert.alert('Company Admin', errorMessage(err, 'Could not update Company Admin access.')),
  });

  if (!MANAGERS.includes(role)) return null;

  const ask = (mode) => {
    if (!companyId) return Alert.alert('Company Admin', 'Select a company first.');
    const make = mode === 'make';
    Alert.alert(
      make ? `Make ${name} a Company Admin?` : `Remove Company Admin access from ${name}?`,
      make
        ? 'They will sign in with the same email and password and will see the full company admin dashboard. They will be signed out of all devices now.'
        : 'They become an ordinary employee again and will see the employee portal. They will be signed out of all devices now.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: make ? 'Make Company Admin' : 'Remove',
          style: make ? 'default' : 'destructive',
          onPress: () => change.mutate(mode),
        },
      ],
    );
  };

  return (
    <Card>
      <Text style={{ color: c.text, fontWeight: '600' }}>Company Admin access</Text>
      <Button
        title="Make Company Admin"
        variant="outline"
        onPress={() => ask('make')}
        loading={change.isPending && change.variables === 'make'}
        disabled={change.isPending}
      />
      <Button
        title="Remove Company Admin"
        variant="outline"
        onPress={() => ask('remove')}
        loading={change.isPending && change.variables === 'remove'}
        disabled={change.isPending || isSelf}
      />
      {isSelf ? <Muted>You cannot remove your own Company Admin access.</Muted> : null}
    </Card>
  );
}
