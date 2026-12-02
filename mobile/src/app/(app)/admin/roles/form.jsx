import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { createRole, getRole, listRoles, updateRole } from '@/api/admin/roles';
import { ChoiceChip, Heading, Wrap } from '@/features/ops/parts';
import {
  RBAC_MODULES,
  grantedActions,
  hasAccess,
  moduleScreenIds,
  moduleUid,
  normalizePermissions,
  offeredActions,
  presetFor,
  screenId,
  screenInfo,
  withAction,
} from '@/features/roles/rbac-modules';
import { errorMessage } from '@/lib/api';
import { useAccess, useScope } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { Pill } from '@/ui/dashboard';
import { Badge, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const STEPS = ['Role details', 'Modules', 'Tabs & permissions', 'Review & submit'];

const permissionsOf = (role) =>
  role?.permissions && typeof role.permissions === 'object' && !Array.isArray(role.permissions) ? role.permissions : {};
const modulesWithGrants = (perms) =>
  RBAC_MODULES.filter((m) => moduleScreenIds(m).some((id) => hasAccess(perms[id])));
const sameName = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

/** A tick box with its label. */
function Tick({ on, label, onPress, bold }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      hitSlop={6}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={20} color={on ? c.primary : c.muted} />
      <Text style={{ color: c.text, fontWeight: bold ? '700' : '500', flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}

/** Step 2: one screen with every action it offers (web "Tabs & Permissions" card). */
const ScreenCard = memo(function ScreenCard({ id, name, value, held, onToggle, onPreset }) {
  const actions = offeredActions(id, held);
  const count = actions.filter((a) => value?.[a]).length;
  return (
    <Card style={{ gap: 10, padding: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Tick on={count > 0} label={name} bold onPress={() => onPreset([id], count > 0 ? 'clear' : 'full')} />
        <Badge label={`${count} ${count === 1 ? 'action' : 'actions'}`} tone={count ? 'primary' : 'muted'} />
      </View>
      <Wrap gap={6}>
        {actions.map((a) => (
          <ChoiceChip key={a} label={a} on={Boolean(value?.[a])} onPress={() => onToggle(id, a, !value?.[a])} />
        ))}
      </Wrap>
    </Card>
  );
});

/** Role wizard (web RolesNewView): details → modules → per-screen actions → review. */
function RoleWizard({ role }) {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { isSuperAdmin, companyId, needsCompany } = useScope();
  const saved = useMemo(() => permissionsOf(role), [role]);
  const isBuiltIn = Boolean(role?.built_in || role?.builtIn);

  const [step, setStep] = useState(0);
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [perms, setPerms] = useState(saved);
  const [selected, setSelected] = useState(() => modulesWithGrants(saved).map(moduleUid));
  const [activeUid, setActiveUid] = useState(() => {
    const first = modulesWithGrants(saved)[0] ?? RBAC_MODULES[0];
    return first ? moduleUid(first) : undefined;
  });
  const [activeSub, setActiveSub] = useState(undefined);
  const [error, setError] = useState('');

  // Server role list, for the duplicate-name check (web loads it the same way).
  const roles = useQuery({ queryKey: ['admin', 'roles'], queryFn: listRoles, staleTime: 0 });
  const nameTakenIn = (list) => (list ?? []).some((r) => String(r.id) !== String(role?.id) && sameName(r.name, name));
  const nameTaken = !isBuiltIn && nameTakenIn(roles.data);

  const onToggle = useCallback(
    (id, action, on) =>
      setPerms((p) => {
        const next = withAction(p[id], action, on);
        const copy = { ...p };
        if (next) copy[id] = next;
        else delete copy[id];
        return copy;
      }),
    [],
  );
  const onPreset = useCallback(
    (ids, kind) =>
      setPerms((p) => {
        const copy = { ...p };
        ids.forEach((id) => {
          const next = presetFor(offeredActions(id, saved[id]), kind);
          if (next) copy[id] = next;
          else delete copy[id];
        });
        return copy;
      }),
    [saved],
  );

  const toggleModule = (uid, on) => {
    const m = RBAC_MODULES.find((x) => moduleUid(x) === uid);
    if (!m) return;
    if (on) {
      setSelected((cur) => (cur.includes(uid) ? cur : [...cur, uid]));
      setActiveUid(uid);
      setActiveSub(m.submodules[0]?.key);
      return;
    }
    setSelected((cur) => cur.filter((k) => k !== uid));
    const ids = moduleScreenIds(m);
    setPerms((cur) => Object.fromEntries(Object.entries(cur).filter(([id]) => !ids.includes(id))));
  };
  const selectAll = () => {
    setSelected(RBAC_MODULES.map(moduleUid));
    if (!selected.includes(activeUid)) setActiveUid(moduleUid(RBAC_MODULES[0]));
  };
  const clearAll = () => {
    // Screens this app's catalog does not have are not shown here, so they are kept.
    const known = new Set(RBAC_MODULES.flatMap(moduleScreenIds));
    setSelected([]);
    setPerms((cur) => Object.fromEntries(Object.entries(cur).filter(([id]) => !known.has(id))));
  };

  const configured = Object.keys(perms).filter((id) => hasAccess(perms[id]));
  const others = configured.filter((id) => !screenInfo(id));
  const selectedModules = RBAC_MODULES.filter((m) => selected.includes(moduleUid(m)));
  const activeModule = selectedModules.find((m) => moduleUid(m) === activeUid) ?? selectedModules[0];
  const sub = activeModule?.submodules.find((s) => s.key === activeSub) ?? activeModule?.submodules[0];

  const canNext =
    step === 0
      ? name.trim().length > 1 && !nameTaken
      : step === 1
        ? selected.length > 0
        : step === 2
          ? selectedModules.some((m) => moduleScreenIds(m).some((id) => hasAccess(perms[id])))
          : true;

  const save = useMutation({
    mutationFn: async () => {
      // Checked against the server's current list right before saving, like the web wizard.
      const fresh = await qc
        .fetchQuery({ queryKey: ['admin', 'roles'], queryFn: listRoles, staleTime: 0 })
        .catch(() => roles.data ?? []);
      if (!isBuiltIn && nameTakenIn(fresh)) throw new Error('A role with this name already exists — choose a different name.');
      const generated = name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      const payload = {
        name: name.trim(),
        code: role?.code || generated,
        description: description.trim(),
        permissions: normalizePermissions(perms, saved),
        // The tree drawn on this screen: the backend registers any module / screen it has not seen yet from it.
        screen_catalog: RBAC_MODULES,
        status: role?.status || 'Active',
        // The web no longer offers the "Admin portal access" switch but still sends the saved value.
        is_admin_portal: Boolean(role?.is_admin_portal),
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
    if (!role && needsCompany) return setError('Select the company this role belongs to.');
    setError('');
    save.mutate();
  };

  const withAct = (a) => configured.filter((id) => perms[id]?.[a]).length;

  return (
    <>
      <Wrap gap={6}>
        {STEPS.map((s, i) => (
          <Pill key={s} label={`${i < step ? '✓' : i + 1} ${s}`} tone={i <= step ? 'primary' : 'gold'} />
        ))}
      </Wrap>

      {step === 0 ? (
        <Card style={{ gap: 16 }}>
          {!role ? <CompanyScopeNotice /> : null}
          <View style={{ gap: 6 }}>
            <Field
              label="Role name *"
              value={name}
              onChangeText={setName}
              editable={!isBuiltIn}
              maxLength={100}
              placeholder="e.g. HR Manager, Payroll Officer, Branch Accountant"
            />
            {isBuiltIn ? <Muted>System built-in: the role name cannot be changed.</Muted> : null}
            {nameTaken ? <ErrorText>A role with this name already exists — choose a different name.</ErrorText> : null}
          </View>
          <Field
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
            placeholder="Describe what responsibilities and scope this role covers…"
          />
        </Card>
      ) : null}

      {step === 1 ? (
        <>
          <Card style={{ gap: 10 }}>
            <Heading>Select modules</Heading>
            <Muted style={{ fontSize: 12 }}>
              Choose the modules this role can access. You will select submodules and actions next.
            </Muted>
            <Wrap>
              <Button size="sm" variant="outline" title="Select all" onPress={selectAll} />
              <Button size="sm" variant="outline" title="Clear" onPress={clearAll} />
            </Wrap>
          </Card>
          {RBAC_MODULES.map((m) => {
            const uid = moduleUid(m);
            const on = selected.includes(uid);
            const screens = m.submodules.reduce((n, s) => n + s.screens.length, 0);
            const picked = moduleScreenIds(m).filter((id) => hasAccess(perms[id])).length;
            return (
              <Pressable
                key={uid}
                onPress={() => toggleModule(uid, !on)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={m.name}>
                <Card style={{ gap: 4, padding: 12, borderColor: on ? c.primary : c.border }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Ionicons name={on ? 'checkbox' : 'square-outline'} size={20} color={on ? c.primary : c.muted} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.text, fontWeight: '700' }}>{m.name}</Text>
                      <Muted style={{ fontSize: 12 }}>
                        {m.submodules.length} {m.submodules.length === 1 ? 'submodule' : 'submodules'} · {screens}{' '}
                        {screens === 1 ? 'screen' : 'screens'}
                      </Muted>
                    </View>
                    {on ? <Badge label={`${picked} selected`} tone="primary" /> : null}
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </>
      ) : null}

      {step === 2 && activeModule && sub ? (
        <>
          <Card style={{ gap: 10 }}>
            <Muted style={{ fontSize: 12, fontWeight: '700' }}>SELECTED MODULES</Muted>
            <Wrap gap={6}>
              {selectedModules.map((m) => (
                <ChoiceChip
                  key={moduleUid(m)}
                  label={m.name}
                  on={m === activeModule}
                  onPress={() => {
                    setActiveUid(moduleUid(m));
                    setActiveSub(m.submodules[0]?.key);
                  }}
                />
              ))}
            </Wrap>
            {activeModule.submodules.length > 1 ? (
              <>
                <Muted style={{ fontSize: 12, fontWeight: '700' }}>SUBMODULES</Muted>
                <Wrap gap={6}>
                  {activeModule.submodules.map((s) => {
                    const ids = s.screens.map((sc) => screenId(activeModule.key, s.key, sc.key));
                    const granted = ids.filter((id) => hasAccess(perms[id])).length;
                    return (
                      <ChoiceChip
                        key={s.key}
                        label={`${s.name} ${granted}/${s.screens.length}`}
                        on={s === sub}
                        onPress={() => setActiveSub(s.key)}
                      />
                    );
                  })}
                </Wrap>
              </>
            ) : null}
          </Card>
          <Card style={{ gap: 10 }}>
            <View style={{ gap: 2 }}>
              <Heading>{sub.name}</Heading>
              <Muted style={{ fontSize: 12 }}>{activeModule.name} · choose the allowed actions for each screen.</Muted>
            </View>
            <Wrap>
              {[
                ['view', 'View only'],
                ['rw', 'R/W'],
                ['full', 'Full'],
              ].map(([kind, label]) => (
                <Button
                  key={kind}
                  size="sm"
                  variant="outline"
                  title={label}
                  onPress={() => onPreset(sub.screens.map((sc) => screenId(activeModule.key, sub.key, sc.key)), kind)}
                />
              ))}
            </Wrap>
          </Card>
          {sub.screens.map((sc) => {
            const id = screenId(activeModule.key, sub.key, sc.key);
            return (
              <ScreenCard
                key={id}
                id={id}
                name={sc.name}
                value={perms[id]}
                held={saved[id]}
                onToggle={onToggle}
                onPreset={onPreset}
              />
            );
          })}
        </>
      ) : null}

      {step === 3 ? (
        <>
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', flexShrink: 1 }}>
                {name || 'Untitled role'}
              </Text>
              <Badge label="Ready to publish" tone="primary" />
            </View>
            <Muted>{description || 'No description provided.'}</Muted>
            <Muted style={{ fontSize: 12 }}>
              {configured.length} screens granted access · {withAct('Edit')} with Edit permissions · {withAct('Delete')}{' '}
              with Delete permissions
            </Muted>
          </Card>
          {RBAC_MODULES.map((m) => {
            const rows = m.submodules.flatMap((s) =>
              s.screens
                .map((sc) => ({ id: screenId(m.key, s.key, sc.key), name: sc.name }))
                .filter((x) => hasAccess(perms[x.id])),
            );
            if (!rows.length) return null;
            return (
              <Card key={moduleUid(m)} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Heading style={{ flexShrink: 1 }}>{m.name}</Heading>
                  <Badge label={`${rows.length} screens`} tone="muted" />
                </View>
                {rows.map((x) => (
                  <View key={x.id} style={{ gap: 4, paddingTop: 6, borderTopWidth: 0.5, borderTopColor: c.border }}>
                    <Text style={{ color: c.text }}>{x.name}</Text>
                    <Wrap gap={4}>
                      {grantedActions(perms[x.id]).map((a) => (
                        <Badge key={a} label={a} tone="success" />
                      ))}
                    </Wrap>
                  </View>
                ))}
              </Card>
            );
          })}
          {others.length ? (
            <Card style={{ gap: 8 }}>
              <Heading>Other screens</Heading>
              <Muted style={{ fontSize: 12 }}>Not on this permission screen: kept as they are.</Muted>
              {others.map((id) => (
                <View key={id} style={{ gap: 4, paddingTop: 6, borderTopWidth: 0.5, borderTopColor: c.border }}>
                  <Text style={{ color: c.text }}>{id}</Text>
                  <Wrap gap={4}>
                    {grantedActions(perms[id]).map((a) => (
                      <Badge key={a} label={a} tone="success" />
                    ))}
                  </Wrap>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      <ErrorText>{error}</ErrorText>
      <Wrap>
        <View style={{ minWidth: '47%', flexGrow: 1 }}>
          <Button
            title={step > 0 ? 'Back' : 'Cancel'}
            variant="outline"
            disabled={save.isPending}
            onPress={() => (step > 0 ? setStep((s) => s - 1) : router.back())}
          />
        </View>
        <View style={{ minWidth: '47%', flexGrow: 1 }}>
          {step < STEPS.length - 1 ? (
            <Button title="Next" disabled={!canNext} onPress={() => setStep((s) => s + 1)} />
          ) : (
            <Button
              title={role ? 'Update role' : 'Create role'}
              loading={save.isPending}
              disabled={!name.trim() || nameTaken || !configured.length || (!role && needsCompany)}
              onPress={submit}
            />
          )}
        </View>
      </Wrap>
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
      {isAdmin && !id ? <RoleWizard /> : null}
      {isAdmin && id && q.error ? <ErrorText>{errorMessage(q.error, 'Could not load the role.')}</ErrorText> : null}
      {isAdmin && id && q.isLoading ? <Loading /> : null}
      {isAdmin && id && q.data ? <RoleWizard key={`${q.data.id}:${q.data.updated ?? ''}`} role={q.data} /> : null}
    </Page>
  );
}
