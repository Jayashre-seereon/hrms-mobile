import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { Notice } from '@/features/ops/Gate';
import { Actions, Heading, NumberField, RemovableChip, Section, ToggleRow, Wrap } from '@/features/ops/parts';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  allPeople,
  isHelpdeskAdmin,
  personById,
  PRIORITIES,
  saveHelpdeskConfig,
  useHelpdeskConfig,
} from '@/web/features/helpdesk/data/helpdesk-data';

/** Departments, agents, categories and the SLA policy (web DeskSettingsWorkspace). */
function DeskSettings({ me }) {
  const saved = useHelpdeskConfig();
  const [d, setD] = useState(saved);
  const [deptId, setDeptId] = useState(saved.departments[0]?.id ?? '');
  const [addAgent, setAddAgent] = useState('');
  // Counts the discards, so the number boxes start again from the saved values.
  const [round, setRound] = useState(0);
  // The stored configuration changed under the draft: start again from it (web re-seeds the draft the same way).
  const [seen, setSeen] = useState(saved);
  if (seen !== saved) {
    setSeen(saved);
    setD(saved);
    setRound((n) => n + 1);
    if (!saved.departments.some((x) => x.id === deptId)) setDeptId(saved.departments[0]?.id ?? '');
  }
  const people = useMemo(() => allPeople(), []);

  const dept = d.departments.find((x) => x.id === deptId);
  const setDept = (patch) =>
    setD({ ...d, departments: d.departments.map((x) => (x.id === deptId ? { ...x, ...patch } : x)) });
  const setCategory = (id, patch) =>
    setDept({ categories: dept.categories.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const setSla = (priority, patch) =>
    setD({ ...d, sla: d.sla.map((x) => (x.priority === priority ? { ...x, ...patch } : x)) });

  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  // SLA hours must be positive with resolution no sooner than first response; prefix must be a clean token.
  const slaOk = d.sla.every(
    (x) => x.firstResponseHours > 0 && x.resolveHours > 0 && x.resolveHours >= x.firstResponseHours,
  );
  const prefixOk = /^[A-Z0-9][A-Z0-9-]{1,14}$/.test(d.ticketPrefix.trim());
  const valid =
    slaOk &&
    prefixOk &&
    Number.isFinite(d.autoCloseDays) &&
    d.autoCloseDays >= 1 &&
    d.departments.every(
      (x) =>
        x.name.trim() &&
        x.headId &&
        x.agentIds.length > 0 &&
        x.categories.length > 0 &&
        x.categories.every((c) => c.name.trim()),
    );
  const problems = [
    !slaOk && 'SLA hours must be above zero and resolution ≥ first response',
    !prefixOk && 'Ticket prefix: 2–15 letters, digits or hyphens',
    !(d.autoCloseDays >= 1) && 'Auto-close must be at least 1 day',
    d.departments.some((x) => !x.agentIds.length) && 'Every department needs at least one agent',
    d.departments.some((x) => !x.name.trim() || x.categories.some((c) => !c.name.trim())) &&
      'Department and category names are required',
  ].filter(Boolean);

  const saveBar = (
    <View style={{ gap: 8 }}>
      {dirty && problems.length > 0 ? <ErrorText>{problems.join(' · ')}</ErrorText> : null}
      <Actions
        actions={[
          {
            title: 'Discard',
            disabled: !dirty,
            onPress: () => {
              setD(saved);
              setRound((n) => n + 1);
              if (!saved.departments.some((x) => x.id === deptId)) setDeptId(saved.departments[0]?.id ?? '');
            },
          },
          {
            title: 'Save',
            variant: 'primary',
            disabled: !dirty || !valid,
            onPress: () => {
              saveHelpdeskConfig(d);
              Alert.alert('Desk Settings', 'Desk configuration saved');
            },
          },
        ]}
      />
    </View>
  );

  const addDepartment = () => {
    let n = d.departments.length + 1;
    while (d.departments.some((x) => x.id === `D${n}`)) n++;
    const id = `D${n}`;
    setD({
      ...d,
      departments: [
        ...d.departments,
        {
          id,
          name: 'New department',
          description: '',
          headId: me.id,
          agentIds: [me.id],
          mailbox: '',
          businessHours: 'Mon–Fri 09:30–18:30',
          categories: [
            { id: `${id}-GEN`, name: 'General', description: '', defaultAgentId: null, defaultPriority: 'Medium' },
          ],
        },
      ],
    });
    setDeptId(id);
    setAddAgent('');
  };

  return (
    <Page>
      <Header title="Desk Settings" />
      <Muted>Service departments, their agents and categories, and the SLA policy that drives every ticket clock.</Muted>
      {saveBar}

      <Section title="SLA policy (hours)">
        {d.sla.map((s) => (
          <View key={s.priority} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <View style={{ width: 80, paddingBottom: 14 }}>
              <Badge label={s.priority} tone="muted" />
            </View>
            <View style={{ flex: 1 }}>
              <NumberField
                key={`first-${s.priority}-${round}`}
                label="first response"
                value={s.firstResponseHours}
                onChange={(v) => setSla(s.priority, { firstResponseHours: v })}
              />
            </View>
            <View style={{ flex: 1 }}>
              <NumberField
                key={`resolve-${s.priority}-${round}`}
                label="resolution"
                value={s.resolveHours}
                onChange={(v) => setSla(s.priority, { resolveHours: v })}
              />
            </View>
          </View>
        ))}
        <NumberField
          key={`close-${round}`}
          label="Auto-close resolved tickets after (days)"
          value={d.autoCloseDays}
          onChange={(v) => setD({ ...d, autoCloseDays: v })}
        />
        <ToggleRow
          label="Requester may pick the agent"
          value={d.allowRequesterPickAgent}
          onValueChange={(v) => setD({ ...d, allowRequesterPickAgent: v })}
        />
        <Field
          label="Ticket ID prefix"
          value={d.ticketPrefix}
          onChangeText={(v) => setD({ ...d, ticketPrefix: v.toUpperCase() })}
          autoCapitalize="characters"
          autoCorrect={false}
        />
      </Section>

      <Section title="Service departments">
        <Select
          label="Department"
          value={deptId}
          onChange={(v) => {
            setDeptId(v);
            setAddAgent('');
          }}
          options={d.departments.map((x) => ({ value: x.id, label: x.name }))}
        />
        <Button title="+ Department" variant="outline" onPress={addDepartment} />
        {dept ? (
          <>
            <Field label="Name" value={dept.name} onChangeText={(v) => setDept({ name: v })} />
            <Select
              label="Head (escalation owner)"
              value={dept.headId}
              onChange={(v) => setDept({ headId: v })}
              options={people.map((p) => ({ value: p.id, label: `${p.name} · ${p.designation}` }))}
            />
            <Field label="Description" value={dept.description} onChangeText={(v) => setDept({ description: v })} />
            <Field
              label="E-mail-to-ticket mailbox"
              value={dept.mailbox}
              onChangeText={(v) => setDept({ mailbox: v })}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field
              label="Business hours"
              value={dept.businessHours}
              onChangeText={(v) => setDept({ businessHours: v })}
            />

            <Heading style={{ fontSize: 13 }}>Agents</Heading>
            <Wrap gap={6}>
              {dept.agentIds.map((a) => (
                <RemovableChip
                  key={a}
                  label={personById(a)?.name ?? a}
                  onRemove={() =>
                    // Categories defaulting to the removed agent fall back to the department head.
                    setDept({
                      agentIds: dept.agentIds.filter((x) => x !== a),
                      categories: dept.categories.map((c) =>
                        c.defaultAgentId === a ? { ...c, defaultAgentId: null } : c,
                      ),
                    })
                  }
                />
              ))}
            </Wrap>
            <Select
              label="Add agent"
              placeholder="Add agent…"
              value={addAgent}
              onChange={setAddAgent}
              options={people
                .filter((p) => !dept.agentIds.includes(p.id))
                .map((p) => ({ value: p.id, label: `${p.name} · ${p.dept}` }))}
            />
            <Button
              title="Add"
              variant="outline"
              disabled={!addAgent}
              onPress={() => {
                setDept({ agentIds: [...dept.agentIds, addAgent] });
                setAddAgent('');
              }}
            />

            <Heading style={{ fontSize: 13 }}>Categories → default owner & priority</Heading>
            {dept.categories.map((c) => (
              <Card key={c.id} style={{ gap: 10 }}>
                <Field
                  label="Category name"
                  value={c.name}
                  placeholder="Category name"
                  onChangeText={(v) => setCategory(c.id, { name: v })}
                />
                <Field
                  label="Description"
                  value={c.description}
                  placeholder="Description"
                  onChangeText={(v) => setCategory(c.id, { description: v })}
                />
                <Select
                  label="Default owner"
                  value={c.defaultAgentId ?? 'head'}
                  onChange={(v) => setCategory(c.id, { defaultAgentId: v === 'head' ? null : v })}
                  options={[
                    { value: 'head', label: 'Department head' },
                    ...dept.agentIds.map((a) => ({ value: a, label: personById(a)?.name ?? a })),
                  ]}
                />
                <Select
                  label="Default priority"
                  value={c.defaultPriority}
                  onChange={(v) => setCategory(c.id, { defaultPriority: v })}
                  options={PRIORITIES.map((p) => ({ value: p, label: p }))}
                />
                <Button
                  title="Remove category"
                  variant="outline"
                  disabled={dept.categories.length === 1}
                  onPress={() => setDept({ categories: dept.categories.filter((x) => x.id !== c.id) })}
                />
              </Card>
            ))}
            <Button
              title="+ Category"
              variant="outline"
              onPress={() =>
                setDept({
                  categories: [
                    ...dept.categories,
                    {
                      id: `${dept.id}-${Date.now().toString(36).toUpperCase()}`,
                      name: '',
                      description: '',
                      defaultAgentId: null,
                      defaultPriority: 'Medium',
                    },
                  ],
                })
              }
            />
          </>
        ) : null}
      </Section>

      {saveBar}
    </Page>
  );
}

export default function DeskSettingsScreen() {
  const me = useCurrentUser();
  if (!isHelpdeskAdmin(me))
    return (
      <Notice
        title="Desk Settings"
        text="Desk settings are limited to helpdesk administrators (Super Admin, Admin, CEO, CTO, CHRO)."
      />
    );
  return <DeskSettings me={me} />;
}
