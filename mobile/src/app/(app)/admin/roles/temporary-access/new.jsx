import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Actions, ChoiceChip, Heading, Wrap } from '@/features/ops/parts';
import { screenLabel } from '@/features/ops/temp-access';
import { Card, ErrorText, Field, Muted, Row } from '@/ui/components';
import { Pill } from '@/ui/dashboard';
import { Badge, DateField, Header, ItemCard, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { can } from '@/web/features/auth/data/auth-session';
import { RBAC_MODULES, actionsForScreen, screenId } from '@/web/features/auth/data/rbac';
import { tempGrantStore } from '@/web/features/auth/data/rbac-store';
import { useOrgUsers } from '@/web/features/auth/data/user-store';
import { ALL_MANAGED_BRANCHES } from '@/web/features/organization/data/branch-session';

const STEPS = ['User & window', 'Modules & permissions', 'Review & submit'];

/** One module of the permission picker; closed modules show how many screens are picked. */
function ModulePicker({ module: m, perms, onToggle }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const picked = m.submodules.reduce(
    (n, s) => n + s.screens.filter((sc) => perms[screenId(m.key, s.key, sc.key)]).length,
    0,
  );
  return (
    <Card style={{ gap: 10 }}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Heading style={{ flex: 1 }}>{m.name}</Heading>
        {picked ? <Badge label={`${picked} selected`} tone="primary" /> : null}
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.muted} />
      </Pressable>
      {open
        ? m.submodules.map((s) => (
            <View key={s.key} style={{ gap: 8 }}>
              <Muted style={{ fontSize: 12, fontWeight: '700' }}>{s.name}</Muted>
              {s.screens.map((sc) => {
                const id = screenId(m.key, s.key, sc.key);
                return (
                  <View key={id} style={{ gap: 6 }}>
                    <Muted>{sc.name}</Muted>
                    <Wrap gap={6}>
                      {/* each screen offers its own actions (web TemporaryAccessTab: actionsForScreen) */}
                      {actionsForScreen(sc).map((a) => {
                        const on = (perms[id] ?? []).includes(a);
                        return <ChoiceChip key={a} label={a} on={on} onPress={() => onToggle(id, a, !on)} />;
                      })}
                    </Wrap>
                  </View>
                );
              })}
            </View>
          ))
        : null}
    </Card>
  );
}

/** Grant temporary access: the web's three-step dialog. */
function Grant() {
  const router = useRouter();
  // Users from the User Assignment store, so people added there can be granted access.
  const ORG_USERS = useOrgUsers();
  const [step, setStep] = useState(0);
  const [user, setUser] = useState('');
  const [branch, setBranch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');
  const [perms, setPerms] = useState({});
  const windowInvalid = Boolean(from) && Boolean(to) && to < from;

  const togglePerm = (id, action, on) =>
    setPerms((p) => {
      const cur = p[id] ?? [];
      const next = on ? Array.from(new Set([...cur, action])) : cur.filter((a) => a !== action);
      const copy = { ...p };
      if (next.length) copy[id] = next;
      else delete copy[id];
      return copy;
    });

  const selected = Object.entries(perms);
  const canNext =
    step === 0 ? Boolean(user && from && to) && !windowInvalid : step === 1 ? selected.length > 0 : true;

  const submit = () => {
    const screens = selected.map(([id, list]) => ({ id, label: screenLabel(id), perms: list }));
    tempGrantStore.set((p) => [
      {
        // Highest existing number + 1 — a count-based ref would collide once the seed and session grants interleave.
        id: `TMP-${String(p.reduce((m, g) => Math.max(m, Number(g.id.replace(/^TMP-/, '')) || 0), 0) + 1).padStart(3, '0')}`,
        user,
        // The grant is matched to the login by e-mail when access is checked.
        userEmail: ORG_USERS.find((u) => u.name === user)?.email,
        branch: branch || 'All branches',
        from,
        to,
        reason,
        screens,
        status: 'Active',
      },
      ...p,
    ]);
    Alert.alert('Temporary Access', `Temporary access granted to ${user} until ${to}`);
    router.back();
  };

  return (
    <Page>
      <Header title="Grant access" />
      <Heading>Grant temporary access</Heading>
      <Muted>Pick the person, the exact screens and permissions, then review before granting.</Muted>
      <Wrap gap={6}>
        {STEPS.map((s, i) => (
          <Pill key={s} label={`${i < step ? '✓' : i + 1} ${s}`} tone={i <= step ? 'primary' : 'gold'} />
        ))}
      </Wrap>

      {step === 0 ? (
        <>
          <Select
            label="User *"
            placeholder="Select user"
            value={user}
            onChange={setUser}
            options={ORG_USERS.map((u) => ({ value: u.name, label: `${u.name} · ${u.email}` }))}
          />
          <Select
            label="Branch scope"
            placeholder="All branches"
            value={branch}
            onChange={setBranch}
            options={ALL_MANAGED_BRANCHES.map((b) => ({ value: b.name, label: b.name }))}
          />
          <DateField label="Valid from *" value={from} onChange={setFrom} />
          <DateField
            label="Valid to *"
            value={to}
            onChange={setTo}
            minimumDate={from ? new Date(`${from}T00:00:00`) : undefined}
          />
          {windowInvalid ? <ErrorText>&quot;Valid to&quot; must be on or after &quot;Valid from&quot;.</ErrorText> : null}
          <Field
            label="Reason"
            value={reason}
            onChangeText={setReason}
            multiline
            placeholder="e.g. Covering payroll during leave"
          />
        </>
      ) : null}

      {step === 1 ? (
        <>
          <Muted>{selected.length} screen(s) selected</Muted>
          {RBAC_MODULES.map((m) => (
            // Two cards can share a module key (Payroll + Claims), so the name is part of the React key.
            <ModulePicker key={`${m.key}::${m.name}`} module={m} perms={perms} onToggle={togglePerm} />
          ))}
        </>
      ) : null}

      {step === 2 ? (
        <>
          <Card style={{ gap: 0 }}>
            <Row label="User" value={user} />
            <Row label="Branch" value={branch || 'All branches'} />
            <Row label="Window" value={`${from} → ${to}`} />
            <Row label="Screens" value={selected.length} />
            {reason ? <Row label="Reason" value={reason} /> : null}
          </Card>
          {selected.map(([id, list]) => (
            <ItemCard key={id} title={screenLabel(id)}>
              <Wrap gap={6} style={{ marginTop: 4 }}>
                {list.map((p) => (
                  <Badge key={p} label={p} tone="primary" />
                ))}
              </Wrap>
            </ItemCard>
          ))}
        </>
      ) : null}

      <Actions
        actions={[
          step > 0
            ? { title: 'Back', onPress: () => setStep((s) => s - 1) }
            : { title: 'Cancel', onPress: () => router.back() },
          step < 2
            ? { title: 'Continue', variant: 'primary', disabled: !canNext, onPress: () => setStep((s) => s + 1) }
            : { title: 'Grant access', variant: 'primary', onPress: submit },
        ]}
      />
    </Page>
  );
}

export default function GrantTemporaryAccessScreen() {
  const page = useOrgPage('/org/roles');
  return (
    <Gate page={page} title="Grant access" allow={can(page.user.role, 'role.manage')}>
      <Grant />
    </Gate>
  );
}
