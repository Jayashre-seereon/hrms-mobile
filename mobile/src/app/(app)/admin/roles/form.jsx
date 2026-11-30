import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { createRole, getRole, updateRole } from '@/api/admin/roles';
import { MODULE_SCREENS, PERMISSION_ACTIONS, RBAC_MODULES } from '@/features/roles/rbac-modules';
import { errorMessage } from '@/lib/api';
import { useAccess, useScope } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const NONE = { View: false, Edit: false, Delete: false };
const KNOWN = new Set(MODULE_SCREENS.flatMap((m) => m.screens.map((s) => s.id)));
/** Edit / Delete need View; removing View removes both (same rule as the web and the backend). */
function withAction(current, action, on) {
  if (action === 'View' && !on) return NONE;
  const next = { ...NONE, ...current, [action]: on };
  if (on) next.View = true;
  return next;
}
/** Screens the role already has that are not in the app's tree: shown too, and kept on save. */
const extraScreens = (perms) =>
  Object.keys(perms ?? {})
    .filter((id) => !KNOWN.has(id))
    .map((id) => ({ id, name: id, sub: 'Other' }));
const ScreenRow = memo(function ScreenRow({ screen, value, onToggle }) {
  const c = useColors();
  return (
    <View style={{ paddingVertical: 8, gap: 6, borderTopWidth: 0.5, borderTopColor: c.border }}>
      <Text style={{ color: c.text }}>{screen.name}</Text>
      <Muted style={{ fontSize: 12 }}>{screen.sub}</Muted>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {PERMISSION_ACTIONS.map((a) => {
          const on = !!value?.[a];
          return (
            <Pressable
              key={a}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => onToggle(screen.id, a, !on)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 6,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: on ? c.primary : c.border,
                backgroundColor: on ? c.primary : c.card,
              }}>
              <Text style={{ color: on ? c.primaryText : c.muted, fontWeight: '600', fontSize: 13 }}>{a}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});
function ModuleCard({ module: m, perms, onToggle, onAll }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const active = m.screens.filter((s) => perms[s.id]?.View).length;
  return (
    <Card style={{ gap: 8, padding: 12 }}>
      <Pressable onPress={() => setOpen((v) => !v)} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: c.text, fontWeight: '600', flexShrink: 1 }}>
          {open ? '▾' : '▸'} {m.name}
        </Text>
        <Muted>
          {active}/{m.screens.length}
        </Muted>
      </Pressable>
      {open ? (
        <>
          <View style={{ flexDirection: 'row', gap: 20 }}>
            {[
              ['full', 'Full access'],
              ['view', 'View only'],
              ['clear', 'Clear'],
            ].map(([kind, label]) => (
              <Pressable key={kind} hitSlop={8} onPress={() => onAll(m.screens.map((s) => s.id), kind)}>
                <Text style={{ color: c.primary, fontWeight: '600' }}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {m.screens.map((s) => (
            <ScreenRow key={s.id} screen={s} value={perms[s.id]} onToggle={onToggle} />
          ))}
        </>
      ) : null}
    </Card>
  );
}
function RoleForm({ role }) {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { isSuperAdmin, companyId, needsCompany } = useScope();
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [adminPortal, setAdminPortal] = useState(Boolean(role?.is_admin_portal));
  const [perms, setPerms] = useState(role?.permissions ?? {});
  const [error, setError] = useState('');
  const onToggle = useCallback(
    (id, action, on) => setPerms((p) => ({ ...p, [id]: withAction(p[id], action, on) })),
    [],
  );
  const onAll = (ids, kind) => {
    const value = { View: kind !== 'clear', Edit: kind === 'full', Delete: kind === 'full' };
    setPerms((p) => ({ ...p, ...Object.fromEntries(ids.map((id) => [id, value])) }));
  };
  const granted = Object.keys(perms).filter((id) => perms[id]?.View);
  const save = useMutation({
    mutationFn: () => {
      const generated = name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      const payload = {
        name: name.trim(),
        code: role?.code || generated,
        description: description.trim(),
        permissions: Object.fromEntries(granted.map((id) => [id, { ...NONE, ...perms[id] }])),
        screen_catalog: RBAC_MODULES,
        status: role?.status || 'Active',
        is_admin_portal: adminPortal,
        // PUT replaces the branch list: send the stored one back so editing permissions does not clear it.
        ...(role ? { branches: role.branches ?? [] } : {}),
        ...(!role && isSuperAdmin ? { company_id: companyId } : {}),
      };
      return role ? updateRole(role.id, payload) : createRole(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
      qc.invalidateQueries({ queryKey: ['admin', 'role'] });
      qc.invalidateQueries({ queryKey: ['admin', 'role-matrix'] });
      router.back();
    },
    onError: (err) => setError(errorMessage(err, 'Unable to save the role.')),
  });
  const submit = () => {
    if (name.trim().length < 2) return setError('Role name must have at least 2 characters.');
    if (!granted.length) return setError('Grant at least one screen.');
    setError('');
    save.mutate();
  };
  const extras = extraScreens(role?.permissions);
  const modules = extras.length
    ? [...MODULE_SCREENS, { key: '__other', name: 'Other screens', screens: extras }]
    : MODULE_SCREENS;
  return (
    <>
      <CompanyScopeNotice />
      <Card style={{ gap: 16 }}>
        <Field label="Role name *" value={name} onChangeText={setName} editable={!role?.built_in} maxLength={100} />
        {role?.built_in ? <Muted>Built-in role names cannot be changed.</Muted> : null}
        <Field label="Description" value={description} onChangeText={setDescription} multiline />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '600' }}>Admin portal access</Text>
            <Muted>People with this role open the admin portal after login.</Muted>
          </View>
          <Switch value={adminPortal} onValueChange={setAdminPortal} />
        </View>
      </Card>
      <Muted>{granted.length} screens granted. Tap a module to change its permissions.</Muted>
      {modules.map((m) => (
        <ModuleCard key={m.key} module={m} perms={perms} onToggle={onToggle} onAll={onAll} />
      ))}
      <ErrorText>{error}</ErrorText>
      <Button
        title={role ? 'Save changes' : 'Create role'}
        onPress={submit}
        loading={save.isPending}
        disabled={!role && needsCompany}
      />
    </>
  );
}
/** Create / edit a role (web RolesNewView): /admin/roles/form[?id=…] */
export default function RoleFormScreen() {
  const { id } = useLocalSearchParams();
  const { isAdmin } = useAccess();
  const q = useQuery({
    queryKey: ['admin', 'role-edit', id],
    queryFn: () => getRole(String(id)),
    enabled: !!id && isAdmin,
    gcTime: 0, // always start from the server's current permissions…
    staleTime: Infinity, // …and never swap them under the user's edits
  });
  return (
    <Page>
      <Header title={id ? 'Edit role' : 'New role'} />
      {!isAdmin ? <Muted>Only a Super Admin or Company Admin can change roles.</Muted> : null}
      {isAdmin && !id ? <RoleForm /> : null}
      {isAdmin && id && q.error ? <ErrorText>{errorMessage(q.error, 'Could not load the role.')}</ErrorText> : null}
      {isAdmin && id && q.isLoading ? <Loading /> : null}
      {isAdmin && id && q.data ? <RoleForm role={q.data} /> : null}
    </Page>
  );
}
