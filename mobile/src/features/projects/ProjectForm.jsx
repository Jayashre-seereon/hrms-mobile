/** Create project (web ProjectPieces → NewProjectForm), with the first tasks created inline. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, DateField, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { pushAlert } from '@/web/features/communications/data/employee-alerts';
import { findEmployee, useDirectory } from '@/web/features/employees/data/employee-directory';
import { ALL_MANAGED_BRANCHES } from '@/web/features/organization/data/branch-session';
import { useDepartments } from '@/web/features/organization/data/dept-data';
import {
  addProject,
  BILLING_TYPES,
  isProjectCodeTaken,
  PROJECT_PHASES,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  PROJECT_TYPES,
} from '@/web/features/projects/data/project-data';
import { todayIso } from '@/web/features/projects/data/task-data';
import { blankTaskDraft, createTaskFromDraft, nameOf, taskDraftValid, uid } from './logic';
import {
  AttachmentsField,
  Buttons,
  LinkEditor,
  minDate,
  PersonSelect,
  RemovableChips,
  SearchSelect,
  Section,
  Strong,
  TextButton,
  Wrap,
} from './parts';
import { TaskFields } from './TaskFields';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SAR'];
export const opt = (list) => list.map((x) => ({ value: x, label: x }));

const blank = () => ({
  name: '',
  code: '',
  client: '',
  clientContact: '',
  clientEmail: '',
  description: '',
  type: 'Client engagement',
  purpose: '',
  objectives: '',
  scope: '',
  deliverables: '',
  department: '',
  branch: '',
  managerId: '',
  sponsorId: '',
  priority: 'Medium',
  status: 'Planning',
  phase: 'Initiation',
  startDate: todayIso(),
  endDate: '',
  billingType: 'Fixed price',
  budget: '',
  currency: 'INR',
  costCentre: '',
  poNumber: '',
  members: [],
  milestones: [],
  risks: '',
  links: [],
  attachments: [],
  tags: '',
});

/** "Milestone + due date → Add", shared with the project detail screen. */
export function MilestoneAdder({ onAdd, placeholder }) {
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  return (
    <View style={{ gap: 8 }}>
      <Field label="Milestone" value={title} onChangeText={setTitle} placeholder={placeholder} />
      <DateField label="Due" value={due} onChange={setDue} />
      <Button
        title="Add milestone"
        variant="outline"
        disabled={!title.trim() || !due}
        onPress={() => {
          onAdd({ id: uid('MS'), title: title.trim(), due, done: false });
          setTitle('');
          setDue('');
        }}
      />
    </View>
  );
}

export function ProjectCreateScreen({ onDone }) {
  const c = useColors();
  const me = useCurrentUser();
  const directory = useDirectory();
  const departments = useDepartments();
  const [d, setD] = useState(blank);
  const set = (patch) => setD((p) => ({ ...p, ...patch }));
  const [tasks, setTasks] = useState([]);
  const [memberId, setMemberId] = useState('');
  const [memberRole, setMemberRole] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const memberIds = [d.managerId, ...d.members.map((m) => m.empId)].filter(Boolean);
  const codeTaken = !!d.code.trim() && isProjectCodeTaken(d.code);
  const emailBad = !!d.clientEmail.trim() && !EMAIL_RE.test(d.clientEmail.trim());
  const budgetBad = d.budget !== '' && !(Number(d.budget) >= 0);
  const valid = !!(
    d.name.trim() &&
    d.code.trim() &&
    !codeTaken &&
    !emailBad &&
    !budgetBad &&
    d.client.trim() &&
    d.managerId &&
    d.startDate &&
    d.endDate &&
    d.endDate >= d.startDate
  );
  const readyTasks = tasks.filter((t) => taskDraftValid(t.d)).length;
  const invalidTasks = tasks.length - readyTasks;

  const setTask = (key, patch) =>
    setTasks((list) => list.map((t) => (t.key === key ? { ...t, d: { ...t.d, ...patch } } : t)));
  const addInlineTask = () =>
    setTasks((list) => [
      ...list.map((t) => ({ ...t, open: false })),
      {
        key: uid('T'),
        open: true,
        d: {
          ...blankTaskDraft('__new__'),
          client: d.client,
          startDate: d.startDate || todayIso(),
          concernedManagerId: d.managerId,
        },
      },
    ]);

  function submit() {
    if (!valid) return;
    const manager = findEmployee(d.managerId);
    const sponsor = d.sponsorId ? findEmployee(d.sponsorId) : undefined;
    const id = addProject({
      name: d.name.trim(),
      code: d.code.trim().toUpperCase(),
      client: d.client.trim(),
      clientContact: d.clientContact.trim() || undefined,
      clientEmail: d.clientEmail.trim() || undefined,
      description: d.description.trim(),
      type: d.type,
      purpose: d.purpose.trim() || undefined,
      objectives: d.objectives.trim() || undefined,
      scope: d.scope.trim() || undefined,
      deliverables: d.deliverables.trim() || undefined,
      department: d.department || undefined,
      branch: d.branch || undefined,
      manager: manager?.name ?? d.managerId,
      managerId: d.managerId,
      sponsorId: d.sponsorId || undefined,
      sponsor: sponsor?.name,
      startDate: d.startDate,
      endDate: d.endDate,
      priority: d.priority,
      status: d.status,
      phase: d.phase,
      billingType: d.billingType,
      budget: Number(d.budget) || undefined,
      currency: d.currency,
      costCentre: d.costCentre.trim() || undefined,
      poNumber: d.poNumber.trim() || undefined,
      members: d.members,
      milestones: d.milestones,
      risks: d.risks.trim() || undefined,
      links: d.links,
      attachments: d.attachments,
      tags: d.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      createdBy: me.name,
    });
    // Tasks under the project — same store as the Tasks module.
    const created = tasks.filter((t) => taskDraftValid(t.d)).map((t) => createTaskFromDraft({ ...t.d, projectId: id }, me));
    // Notify manager + members.
    [d.managerId, ...d.members.map((m) => m.empId)]
      .filter((x, i, a) => x && x !== me.id && a.indexOf(x) === i)
      .forEach((empId) =>
        pushAlert({
          empId,
          kind: 'general',
          to: '/emp/projects',
          title: `Added to project ${d.code.trim().toUpperCase()} — ${d.name.trim()}`,
          body: `${d.client.trim()} · ${d.startDate} → ${d.endDate} · ${created.length} task(s) created${empId === d.managerId ? ' · you are the project manager' : ''}.`,
        }),
      );
    Alert.alert('Projects & Assignments', `${id} created${created.length ? ` with ${created.length} task(s)` : ''}`);
    onDone(id);
  }

  return (
    <Page>
      <Header title="Create project" />
      <Muted>
        Engagement details, purpose & scope, people, commercials, milestones and the first set of tasks — tasks added
        here appear in the Tasks tab, the Tasks module and each assignee&apos;s portal.
      </Muted>

      <Section n={1} title="Project" sub="What the project is and who it is for">
        <Field
          label="Project name *"
          value={d.name}
          onChangeText={(v) => set({ name: v })}
          placeholder="e.g. Odisha Power — Smart Metering Analytics"
        />
        <View style={{ gap: 4 }}>
          <Field
            label="Project code *"
            value={d.code}
            onChangeText={(v) => set({ code: v.toUpperCase() })}
            placeholder="OPT-SMA"
            autoCapitalize="characters"
            error={codeTaken ? 'This code is already used by another project' : undefined}
          />
          {codeTaken ? null : <Muted style={{ fontSize: 12 }}>Short unique code</Muted>}
        </View>
        <Select
          label="Project type"
          value={d.type}
          onChange={(v) =>
            set({
              type: v,
              billingType:
                v === 'Internal product' || v === 'R&D / POC' || v === 'Infrastructure'
                  ? 'Non-billable (internal)'
                  : d.billingType,
            })
          }
          options={opt(PROJECT_TYPES)}
        />
        <Field
          label="Client / beneficiary *"
          value={d.client}
          onChangeText={(v) => set({ client: v })}
          placeholder="Client name or 'Internal'"
        />
        <Field
          label="Client contact"
          value={d.clientContact}
          onChangeText={(v) => set({ clientContact: v })}
          placeholder="Name, designation"
        />
        <Field
          label="Client email"
          value={d.clientEmail}
          onChangeText={(v) => set({ clientEmail: v })}
          placeholder="contact@client.com"
          keyboardType="email-address"
          autoCapitalize="none"
          error={emailBad ? 'Enter a valid e-mail address' : undefined}
        />
        <Field
          label="Short description"
          multiline
          value={d.description}
          onChangeText={(v) => set({ description: v })}
          placeholder="One or two lines that appear on the project card"
        />
      </Section>

      <Section n={2} title="Purpose, objectives & scope">
        <View style={{ gap: 4 }}>
          <Field label="Purpose" multiline value={d.purpose} onChangeText={(v) => set({ purpose: v })} />
          <Muted style={{ fontSize: 12 }}>Why this project exists — the business need</Muted>
        </View>
        <View style={{ gap: 4 }}>
          <Field
            label="Objectives / success criteria"
            multiline
            value={d.objectives}
            onChangeText={(v) => set({ objectives: v })}
          />
          <Muted style={{ fontSize: 12 }}>Measurable outcomes</Muted>
        </View>
        <Field
          label="Scope (in / out)"
          multiline
          value={d.scope}
          onChangeText={(v) => set({ scope: v })}
          placeholder="In scope: … Out of scope: …"
        />
        <Field
          label="Deliverables"
          multiline
          value={d.deliverables}
          onChangeText={(v) => set({ deliverables: v })}
          placeholder="What is handed over — modules, documents, environments"
        />
        <Field label="Risks & assumptions" multiline value={d.risks} onChangeText={(v) => set({ risks: v })} />
      </Section>

      <Section n={3} title="People & ownership" sub="Manager, sponsor, department, branch and team members">
        <PersonSelect label="Project manager *" value={d.managerId} onChange={(id) => set({ managerId: id })} />
        <PersonSelect
          label="Sponsor / accountable executive"
          value={d.sponsorId}
          onChange={(id) => set({ sponsorId: id })}
        />
        <Select
          label="Department"
          value={d.department || 'none'}
          onChange={(v) =>
            set({
              department: v === 'none' ? '' : v,
              costCentre: d.costCentre || departments.find((x) => x.name === v)?.costCentre || '',
            })
          }
          options={[
            { value: 'none', label: '—' },
            // Companies can share a department name: the web select treats those as one value.
            ...opt([...new Set(departments.map((x) => x.name))]),
          ]}
        />
        <Select
          label="Branch / location"
          value={d.branch || 'none'}
          onChange={(v) => set({ branch: v === 'none' ? '' : v })}
          options={[{ value: 'none', label: '—' }, ...opt(ALL_MANAGED_BRANCHES.map((b) => `${b.office} · ${b.name}`))]}
        />
        <Select label="Priority" value={d.priority} onChange={(v) => set({ priority: v })} options={opt(PROJECT_PRIORITIES)} />
        <Select label="Status" value={d.status} onChange={(v) => set({ status: v })} options={opt(PROJECT_STATUSES)} />

        <View style={{ gap: 8 }}>
          <Strong>Team members (the manager is added automatically)</Strong>
          <RemovableChips
            items={d.members.map((m) => ({ key: m.empId, label: `${m.name} · ${m.role}` }))}
            onRemove={(id) => set({ members: d.members.filter((x) => x.empId !== id) })}
          />
          {d.members.length === 0 ? <Muted style={{ fontSize: 12 }}>No members yet.</Muted> : null}
          <SearchSelect
            label="Employee"
            value={memberId}
            onChange={setMemberId}
            options={directory
              .filter((e) => e.id !== d.managerId && !d.members.some((m) => m.empId === e.id))
              .map((e) => ({ value: e.id, label: `${e.name} · ${e.role}` }))}
          />
          <Field
            label="Role on project"
            value={memberRole}
            onChangeText={setMemberRole}
            placeholder="e.g. Backend Lead"
          />
          <Button
            title="Add member"
            variant="outline"
            disabled={!memberId}
            onPress={() => {
              const e = findEmployee(memberId);
              if (!e) return;
              set({ members: [...d.members, { empId: e.id, name: e.name, role: memberRole.trim() || e.role }] });
              setMemberId('');
              setMemberRole('');
            }}
          />
        </View>
      </Section>

      <Section n={4} title="Timeline, phase & commercials">
        <DateField label="Start date *" value={d.startDate} onChange={(v) => set({ startDate: v })} />
        <DateField
          label="Planned end date *"
          value={d.endDate}
          minimumDate={minDate(d.startDate)}
          onChange={(v) => set({ endDate: v })}
        />
        <Select label="Current phase" value={d.phase} onChange={(v) => set({ phase: v })} options={opt(PROJECT_PHASES)} />
        <Select
          label="Billing type"
          value={d.billingType}
          onChange={(v) => set({ billingType: v })}
          options={opt(BILLING_TYPES)}
        />
        <Field
          label="Budget / contract value"
          keyboardType="decimal-pad"
          value={d.budget}
          onChangeText={(v) => set({ budget: v })}
          placeholder="0"
        />
        <Select label="Currency" value={d.currency} onChange={(v) => set({ currency: v })} options={opt(CURRENCIES)} />
        <Field
          label="Cost centre"
          value={d.costCentre}
          onChangeText={(v) => set({ costCentre: v })}
          placeholder="CC-1001"
        />
        <Field
          label="PO / contract reference"
          value={d.poNumber}
          onChangeText={(v) => set({ poNumber: v })}
          placeholder="PO-2026-…"
        />
        <View style={{ gap: 8 }}>
          <Strong>Milestones</Strong>
          {d.milestones.map((m) => (
            <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="flag-outline" size={16} color={c.primary} />
              <Strong style={{ flex: 1, fontWeight: '400' }}>{m.title}</Strong>
              <Muted style={{ fontSize: 12 }}>{m.due}</Muted>
              <Pressable
                onPress={() => set({ milestones: d.milestones.filter((x) => x.id !== m.id) })}
                accessibilityLabel={`Delete milestone ${m.title}`}
                hitSlop={10}>
                <Ionicons name="trash-outline" size={18} color={c.danger} />
              </Pressable>
            </View>
          ))}
          <MilestoneAdder
            placeholder="e.g. UAT sign-off"
            onAdd={(m) => setD((p) => ({ ...p, milestones: [...p.milestones, m] }))}
          />
        </View>
      </Section>

      <Section n={5} title="Links, documents & tags">
        <LinkEditor
          links={d.links}
          onChange={(links) => set({ links })}
          label={linkLabel}
          setLabel={setLinkLabel}
          url={linkUrl}
          setUrl={setLinkUrl}
          labelHint="SOW / repo / board"
        />
        <AttachmentsField
          value={d.attachments}
          onChange={(v) => set({ attachments: v })}
          label="Documents"
          hint="SOW, proposal, contract, architecture"
        />
        <View style={{ gap: 4 }}>
          <Field
            label="Tags"
            value={d.tags}
            onChangeText={(v) => set({ tags: v })}
            placeholder="fintech, cloud, migration"
            autoCapitalize="none"
          />
          <Muted style={{ fontSize: 12 }}>comma separated</Muted>
        </View>
      </Section>

      <Section
        n={6}
        title="Tasks under this project"
        sub="Optional — create the first tasks now; each one is a full task with assignees, timeline and estimated delivery">
        <Muted style={{ fontSize: 12 }}>
          {memberIds.length
            ? 'Assignees are limited to the project manager and members added above.'
            : 'Add a manager / members first to assign tasks.'}
        </Muted>
      </Section>
      {tasks.map((t, i) => {
        const ready = taskDraftValid(t.d);
        return (
          <View key={t.key} style={{ gap: 12 }}>
            <Card style={{ gap: 8, borderColor: ready ? c.primary : c.border }}>
              <Wrap>
                <Badge label={`Task ${i + 1}`} tone="muted" />
                <Badge label={ready ? 'Ready' : 'Incomplete'} tone={ready ? 'primary' : 'warning'} />
              </Wrap>
              <Strong>{t.d.name || 'Untitled task'}</Strong>
              {t.d.assignees.length ? (
                <Muted style={{ fontSize: 12 }}>
                  {t.d.assignees.map(nameOf).join(', ')}
                  {t.d.dueDate ? ` · due ${t.d.dueDate}` : ''}
                </Muted>
              ) : null}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <TextButton
                  icon={t.open ? 'chevron-up' : 'create-outline'}
                  label={t.open ? 'Collapse' : 'Edit'}
                  onPress={() => setTasks((list) => list.map((x) => (x.key === t.key ? { ...x, open: !x.open } : x)))}
                />
                <TextButton
                  danger
                  icon="trash-outline"
                  label="Remove"
                  onPress={() => setTasks((list) => list.filter((x) => x.key !== t.key))}
                />
              </View>
            </Card>
            {t.open ? (
              <TaskFields
                d={t.d}
                set={(patch) => setTask(t.key, patch)}
                lockProject
                restrictAssignees={memberIds.length ? memberIds : undefined}
              />
            ) : null}
          </View>
        );
      })}
      <Button title="Add task under this project" variant="outline" onPress={addInlineTask} />

      {invalidTasks > 0 ? <Muted>{invalidTasks} task(s) incomplete — they will be skipped</Muted> : null}
      <Buttons>
        <Button key="cancel" title="Cancel" variant="outline" onPress={() => onDone()} />
        <Button
          key="save"
          title={`Create project${readyTasks ? ` & ${readyTasks} task(s)` : ''}`}
          disabled={!valid}
          onPress={submit}
        />
      </Buttons>
    </Page>
  );
}
