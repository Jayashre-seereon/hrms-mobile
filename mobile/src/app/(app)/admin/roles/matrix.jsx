import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { getPermissionMatrix } from '@/api/admin/roles';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card, Field, Muted } from '@/ui/components';
import { Header, QueryList, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const ACTIONS = ['View', 'Edit', 'Delete'];
/** Permission matrix (web PermissionMatrixTab): one card per screen listing what each role may do there. */
export default function RoleMatrixScreen() {
  const c = useColors();
  const q = useQuery({ queryKey: ['admin', 'role-matrix'], queryFn: getPermissionMatrix });
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('');
  const [roleId, setRoleId] = useState('');
  const rows = q.data?.matrix ?? [];
  const roles = q.data?.roles ?? [];
  const shown = roles.filter((r) => !roleId || r.id === roleId);
  const term = search.trim().toLowerCase();
  const list = {
    ...q,
    data: rows.filter(
      (s) =>
        (!module || s.module_name === module) &&
        (!term || `${s.screen_name} ${s.module_name} ${s.screen_code}`.toLowerCase().includes(term)),
    ),
  };
  const modules = [...new Set(rows.map((s) => s.module_name))];
  return (
    <View style={{ flex: 1 }}>
      <Header title="Permission matrix" />
      <QueryList
        query={list}
        keyOf={(s) => s.screen_code}
        empty="No screens found."
        header={
          <View style={{ gap: 12 }}>
            <CompanyScopeNotice />
            <Field label="Search" value={search} onChangeText={setSearch} placeholder="Screen or module" />
            <Select
              label="Module"
              value={module}
              onChange={setModule}
              options={[{ label: 'All modules', value: '' }, ...modules.map((m) => ({ label: m, value: m }))]}
            />
            <Select
              label="Role"
              value={roleId}
              onChange={setRoleId}
              options={[{ label: 'All roles', value: '' }, ...roles.map((r) => ({ label: r.name, value: r.id }))]}
            />
          </View>
        }
        renderItem={(s) => {
          const granted = shown
            .map((r) => [r, ACTIONS.filter((a) => s.permissions?.[r.id]?.[a])])
            .filter(([, acts]) => acts.length);
          return (
            <Card style={{ gap: 4 }}>
              <Text style={{ color: c.text, fontWeight: '600' }}>{s.screen_name}</Text>
              <Muted>{s.module_name}</Muted>
              {granted.length ? null : <Muted>No access</Muted>}
              {granted.map(([r, acts]) => (
                <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ color: c.text, flexShrink: 1 }}>{r.name}</Text>
                  <Text style={{ color: c.primary, fontWeight: '600' }}>{acts.join(' · ')}</Text>
                </View>
              ))}
            </Card>
          );
        }}
      />
    </View>
  );
}
