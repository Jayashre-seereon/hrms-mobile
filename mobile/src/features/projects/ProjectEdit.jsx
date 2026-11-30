/** Edit project (web ProjectPieces → EditProjectForm). */
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, ErrorText, Field, Muted } from '@/ui/components';
import { DateField, Header, Page, Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  BILLING_TYPES,
  isProjectCodeTaken,
  PROJECT_PHASES,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  updateProject,
} from '@/web/features/projects/data/project-data';
import { todayIso } from '@/web/features/projects/data/task-data';
import { Buttons, minDate } from './parts';
import { EMAIL_RE, opt } from './ProjectForm';

export function ProjectEditScreen({ project, onDone }) {
  const me = useCurrentUser();
  const [f, setF] = useState(() => ({ ...project }));
  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  // Kept as text so that decimals can be typed.
  const [budget, setBudget] = useState(String(project.budget ?? ''));
  const codeTaken = !!f.code.trim() && isProjectCodeTaken(f.code, project.id);
  const emailBad = !!f.clientEmail?.trim() && !EMAIL_RE.test(f.clientEmail.trim());
  const valid = !!(
    f.name.trim() &&
    f.code.trim() &&
    !codeTaken &&
    !emailBad &&
    f.client.trim() &&
    f.startDate &&
    f.endDate &&
    f.endDate >= f.startDate
  );
  const area = (label, key) => (
    <Field label={label} multiline value={f[key] ?? ''} onChangeText={(v) => set({ [key]: v })} />
  );
  const line = (label, key, props) => (
    <Field label={label} value={f[key] ?? ''} onChangeText={(v) => set({ [key]: v })} {...props} />
  );

  return (
    <Page>
      <Header title="Edit project" />
      <Muted>
        {project.id} · {project.code}
      </Muted>
      {line('Project name', 'name')}
      <Field
        label="Code"
        value={f.code}
        autoCapitalize="characters"
        onChangeText={(v) => set({ code: v.toUpperCase() })}
      />
      {line('Client', 'client')}
      {line('Client contact', 'clientContact')}
      {line('Client email', 'clientEmail', { keyboardType: 'email-address', autoCapitalize: 'none' })}
      {area('Description', 'description')}
      {area('Purpose', 'purpose')}
      {area('Objectives', 'objectives')}
      {area('Scope', 'scope')}
      {area('Deliverables', 'deliverables')}
      {area('Risks & assumptions', 'risks')}
      <Select
        label="Type"
        value={f.type ?? 'Client engagement'}
        onChange={(v) => set({ type: v })}
        options={opt(PROJECT_TYPES)}
      />
      <Select label="Priority" value={f.priority} onChange={(v) => set({ priority: v })} options={opt(PROJECT_PRIORITIES)} />
      <Select label="Status" value={f.status} onChange={(v) => set({ status: v })} options={opt(PROJECT_STATUSES)} />
      <Select
        label="Phase"
        value={f.phase ?? 'Initiation'}
        onChange={(v) => set({ phase: v })}
        options={opt(PROJECT_PHASES)}
      />
      <DateField label="Start date" value={f.startDate} onChange={(v) => set({ startDate: v })} />
      <DateField
        label="End date"
        value={f.endDate}
        minimumDate={minDate(f.startDate)}
        onChange={(v) => set({ endDate: v })}
      />
      <Select
        label="Billing type"
        value={f.billingType ?? 'Fixed price'}
        onChange={(v) => set({ billingType: v })}
        options={opt(BILLING_TYPES)}
      />
      <Field
        label={`Budget (${f.currency ?? 'INR'})`}
        keyboardType="decimal-pad"
        value={budget}
        onChangeText={(v) => {
          setBudget(v);
          set({ budget: Number(v) || undefined });
        }}
      />
      {line('Cost centre', 'costCentre')}
      {line('PO / contract', 'poNumber')}
      <View style={{ gap: 4 }}>
        <Field
          label="Progress override (%)"
          keyboardType="number-pad"
          value={String(f.progress ?? 0)}
          onChangeText={(v) => set({ progress: Math.max(0, Math.min(100, Number(v) || 0)) })}
        />
        <Muted style={{ fontSize: 12 }}>Live progress is the average of task progress when tasks exist</Muted>
      </View>
      {/* Same rule as the web: the box is rebuilt from the saved list on every keystroke. */}
      <Field
        label="Tags"
        autoCapitalize="none"
        value={(f.tags ?? []).join(', ')}
        onChangeText={(v) =>
          set({
            tags: v
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
          })
        }
      />
      {valid ? null : (
        <ErrorText>
          {codeTaken
            ? 'Project code is already in use.'
            : emailBad
              ? 'Client e-mail is not valid.'
              : 'Name, code, client and a valid date range are required.'}
        </ErrorText>
      )}
      <Buttons>
        <Button key="cancel" title="Cancel" variant="outline" onPress={onDone} />
        <Button
          key="save"
          title="Save changes"
          disabled={!valid}
          onPress={() => {
            const { id, ...rest } = f;
            updateProject(id, {
              ...rest,
              history: [
                { at: todayIso(), by: me.name, action: 'Project details updated' },
                ...(project.history ?? []),
              ],
            });
            Alert.alert('Projects & Assignments', 'Project updated');
            onDone();
          }}
        />
      </Buttons>
    </Page>
  );
}
