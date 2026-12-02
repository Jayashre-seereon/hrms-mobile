import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { getPermissionMatrix } from '@/api/admin/roles';
import { Wrap } from '@/features/ops/parts';
import { RBAC_MODULES, grantedActions, moduleUid, screenId } from '@/features/roles/rbac-modules';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card, Field, Muted } from '@/ui/components';
import { Badge, Header, QueryList, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';

/** Every screen of the role permission catalog (web PermissionMatrixTab allScreens). */
const ALL_SCREENS = RBAC_MODULES.flatMap((m) =>
  m.submodules.flatMap((s) =>
    s.screens.map((sc) => ({
      id: screenId(m.key, s.key, sc.key),
      moduleUid: moduleUid(m),
      module: m.name,
      submodule: s.name,
      screen: sc.name,
    })),
  ),
);

/** Permission matrix (web PermissionMatrixTab): one card per screen listing every action each role holds there. */
export default function RoleMatrixScreen() {
  const c = useColors();
  const q = useQuery({ queryKey: ['admin', 'role-matrix'], queryFn: getPermissionMatrix });
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('');
  const [roleId, setRoleId] = useState('');
  const roles = Array.isArray(q.data?.roles) ? q.data.roles : [];
  const byCode = useMemo(
    () => new Map((q.data?.matrix ?? []).map((row) => [row.screen_code, row.permissions ?? {}])),
    [q.data],
  );
  const shown = roles.filter((r) => !roleId || r.id === roleId);
  const term = search.trim().toLowerCase();
  const list = {
    ...q,
    data: q.data
      ? ALL_SCREENS.filter(
          (s) =>
            (!module || s.moduleUid === module) &&
            (!term || `${s.screen} ${s.module} ${s.submodule} ${s.id}`.toLowerCase().includes(term)),
        )
      : undefined,
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Permission matrix" />
      <QueryList
        query={list}
        keyOf={(s) => s.id}
        empty="No screens found."
        header={
          <View style={{ gap: 12 }}>
            <CompanyScopeNotice />
            <Field label="Search" value={search} onChangeText={setSearch} placeholder="Screen or module" />
            <Select
              label="Module"
              value={module}
              onChange={setModule}
              options={[
                { label: 'All modules', value: '' },
                ...RBAC_MODULES.map((m) => ({ label: m.name, value: moduleUid(m) })),
              ]}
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
          const perms = byCode.get(s.id) ?? {};
          const granted = shown
            .map((r) => [r, grantedActions(perms[r.id] ?? perms[r.name])])
            .filter(([, acts]) => acts.length);
          return (
            <Card style={{ gap: 6 }}>
              <View style={{ gap: 2 }}>
                <Text style={{ color: c.text, fontWeight: '600' }}>{s.screen}</Text>
                <Muted style={{ fontSize: 12 }}>
                  {s.module} › {s.submodule}
                </Muted>
              </View>
              {granted.length ? null : <Muted>No access</Muted>}
              {granted.map(([r, acts]) => (
                <View key={r.id} style={{ gap: 4, paddingTop: 6, borderTopWidth: 0.5, borderTopColor: c.border }}>
                  <Text style={{ color: c.text }}>{r.name}</Text>
                  <Wrap gap={4}>
                    {acts.map((a) => (
                      <Badge key={a} label={a} tone={a === 'Delete' ? 'danger' : 'primary'} />
                    ))}
                  </Wrap>
                </View>
              ))}
            </Card>
          );
        }}
      />
    </View>
  );
}
