import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { PersonPicker, ticketHref } from '@/features/helpdesk/parts';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  agentsOf,
  createTicket,
  IMPACTS,
  isAgent,
  isConfidential,
  isHelpdeskAdmin,
  personById,
  PRIORITIES,
  slaFor,
  useHelpdeskConfig,
} from '@/web/features/helpdesk/data/helpdesk-data';

const MAX_BYTES = 10 * 1024 * 1024;
const RELATED = ['none', 'Employee', 'Asset', 'Payroll period', 'Leave request', 'Other'];

/** A removable name (watcher, attachment). */
function Chip({ label, onRemove }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onRemove}
      accessibilityLabel={`Remove ${label}`}
      style={{ borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
      <Text style={{ color: c.text, fontSize: 12.5 }}>{label} ✕</Text>
    </Pressable>
  );
}

function Step({ title }) {
  const c = useColors();
  return <Text style={{ color: c.text, fontWeight: '800', fontSize: 15 }}>{title}</Text>;
}

/** Raise a Ticket (web /helpdesk/new). */
export default function NewTicketScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const me = useCurrentUser();
  const cfg = useHelpdeskConfig();
  const [deptId, setDeptId] = useState(params.dept ? String(params.dept) : '');
  const [catId, setCatId] = useState(params.dept && params.cat ? String(params.cat) : '');
  const [assigneeId, setAssigneeId] = useState('auto');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('');
  const [impact, setImpact] = useState('Individual');
  const [onBehalf, setOnBehalf] = useState(null);
  const [watchers, setWatchers] = useState([]);
  const [files, setFiles] = useState([]);
  const [tags, setTags] = useState('');
  const [relatedKind, setRelatedKind] = useState('none');
  const [relatedRef, setRelatedRef] = useState('');

  const dept = cfg.departments.find((d) => d.id === deptId);
  const cat = dept?.categories.find((c) => c.id === catId);
  const agents = dept ? agentsOf(dept.id) : [];
  const effPriority = priority || cat?.defaultPriority || 'Medium';
  const sla = slaFor(effPriority, cfg);
  const autoOwner = cat ? personById(cat.defaultAgentId ?? dept.headId) : null;
  const confidential = Boolean(cat) && isConfidential({ categoryId: cat.id });
  const canRaiseOnBehalf = isHelpdeskAdmin(me) || isAgent(me) || ['HR', 'Manager', 'HOD'].includes(me.role);
  const errors = [
    !deptId && 'Choose a service department',
    (!catId || !cat) && 'Choose a category',
    files.some((f) => f.size > MAX_BYTES) && 'Attachments are limited to 10 MB each',
    subject.trim().length < 8 && 'Subject needs at least 8 characters',
    description.trim().length < 20 && 'Describe the issue in at least 20 characters',
  ].filter(Boolean);

  const addFiles = async () => {
    const result = await DocumentPicker.getDocumentAsync({ multiple: true });
    if (result.canceled) return;
    const picked = result.assets.map((a) => ({ name: a.name, size: a.size ?? 0, type: a.mimeType ?? '' }));
    setFiles((list) => [...list, ...picked.filter((f) => !list.some((x) => x.name === f.name))]);
  };

  const submit = () => {
    const result = createTicket({
      subject,
      description,
      departmentId: deptId,
      categoryId: catId,
      priority: effPriority,
      impact,
      requester: me,
      onBehalfOfId: onBehalf?.id,
      assigneeId: assigneeId === 'auto' || confidential ? null : assigneeId,
      watcherIds: watchers.map((w) => w.id),
      attachments: files,
      tags: tags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      related: relatedKind !== 'none' && relatedRef.trim() ? { kind: relatedKind, ref: relatedRef.trim() } : undefined,
    });
    Alert.alert('Helpdesk', result.message);
    if (result.ok && result.id) router.replace(ticketHref(result.id));
  };

  return (
    <Page>
      <Header title="Raise a Ticket" />
      <Muted>Pick the department that owns the issue, then the category.</Muted>

      <Step title="1 · Who should handle this?" />
      <Select
        label="Service department *"
        value={deptId}
        onChange={(v) => {
          setDeptId(v);
          setCatId('');
          setAssigneeId('auto');
        }}
        options={cfg.departments.map((d) => ({ value: d.id, label: d.name }))}
      />
      {dept ? (
        <>
          <Muted>
            {dept.description} {dept.businessHours}
          </Muted>
          <Select
            label="Category *"
            placeholder="What is it about?"
            value={catId}
            onChange={(v) => {
              setCatId(v);
              setAssigneeId('auto');
              setPriority('');
            }}
            options={dept.categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          {cat ? <Muted>{cat.description}</Muted> : null}
          {cat && cfg.allowRequesterPickAgent && !confidential ? (
            <Select
              label="Concerned person"
              value={assigneeId}
              onChange={setAssigneeId}
              options={[
                { value: 'auto', label: `Auto — ${autoOwner?.name ?? 'department owner'}` },
                ...agents.map((a) => ({ value: a.id, label: `${a.name} · ${a.designation}` })),
              ]}
            />
          ) : null}
          <Muted>
            Agents of {dept.name}; escalation owner {personById(dept.headId)?.name}.
          </Muted>
        </>
      ) : null}

      <Step title="2 · What is the issue?" />
      <Field
        label={`Subject * (${subject.length}/140)`}
        value={subject}
        onChangeText={setSubject}
        maxLength={140}
        placeholder="e.g. July payslip shows LOP despite approved leave"
      />
      <Field
        label="Description *"
        value={description}
        onChangeText={setDescription}
        multiline
        style={{ minHeight: 120, textAlignVertical: 'top' }}
        placeholder="What happened, when it started, what you expected, reference IDs…"
      />
      <Select
        label="Priority"
        placeholder="Set by category"
        value={priority || cat?.defaultPriority || ''}
        onChange={setPriority}
        options={PRIORITIES.map((p) => ({ value: p, label: p }))}
      />
      <Muted>
        Respond ≤ {sla.firstResponseHours} h · resolve ≤ {sla.resolveHours} h
      </Muted>
      <Select label="Impact" value={impact} onChange={setImpact} options={IMPACTS.map((i) => ({ value: i, label: i }))} />
      <Field label="Tags (comma separated)" value={tags} onChangeText={setTags} placeholder="payroll, lop" autoCapitalize="none" />
      <Select
        label="Related item"
        value={relatedKind}
        onChange={setRelatedKind}
        options={RELATED.map((k) => ({ value: k, label: k === 'none' ? 'None' : k }))}
      />
      {relatedKind !== 'none' ? (
        <Field label="Reference" value={relatedRef} onChangeText={setRelatedRef} placeholder="e.g. PR-202607, LVA-5003" />
      ) : null}
      <Button title="Add files (≤ 10 MB each)" variant="outline" onPress={addFiles} />
      {files.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {files.map((f) => (
            <Chip
              key={f.name}
              label={`${f.name} ${Math.round(f.size / 1024)} KB`}
              onRemove={() => setFiles((list) => list.filter((x) => x.name !== f.name))}
            />
          ))}
        </View>
      ) : null}

      <Step title="3 · Other people involved" />
      <PersonPicker
        label="Watchers / CC (they see every update)"
        exclude={[me.id, ...watchers.map((w) => w.id)]}
        onPick={(p) => setWatchers((list) => [...list, p])}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {watchers.map((w) => (
          <Chip key={w.id} label={w.name} onRemove={() => setWatchers((list) => list.filter((x) => x.id !== w.id))} />
        ))}
      </View>
      {canRaiseOnBehalf ? (
        onBehalf ? (
          <View style={{ gap: 6 }}>
            <Muted>Raise on behalf of</Muted>
            <View style={{ flexDirection: 'row' }}>
              <Chip label={`${onBehalf.name} · ${onBehalf.dept}`} onRemove={() => setOnBehalf(null)} />
            </View>
          </View>
        ) : (
          <PersonPicker
            label="Raise on behalf of (managers / HR / agents)"
            exclude={[me.id]}
            onPick={setOnBehalf}
            placeholder="Requester name or ID…"
          />
        )
      ) : null}

      <Card style={{ gap: 8 }}>
        <Step title="Routing preview" />
        <Muted>
          Raised by {onBehalf ? `${onBehalf.name} (via ${me.name})` : me.name}
          {dept ? ` with ${dept.name}` : ''}
          {cat ? ` under ${cat.name}` : ''}.
        </Muted>
        <Muted>
          Assigned to{' '}
          {assigneeId !== 'auto' ? personById(assigneeId)?.name : (autoOwner?.name ?? '— choose a category —')}
        </Muted>
        {dept ? (
          <Muted>
            Escalates to {personById(dept.headId)?.name} · mailbox {dept.mailbox}
          </Muted>
        ) : null}
        <View style={{ flexDirection: 'row' }}>
          <Badge label={`${effPriority} priority · ${impact} impact`} tone="primary" />
        </View>
        {errors.map((e) => (
          <ErrorText key={e}>• {e}</ErrorText>
        ))}
      </Card>
      <Button title="Submit ticket" disabled={errors.length > 0} onPress={submit} />
      <Muted>
        Tickets are visible to you, the assignee, the department&apos;s agents, watchers and HR. Grievances go to the HR
        desk&apos;s confidential category and are routed only to the CHRO.
      </Muted>
    </Page>
  );
}
