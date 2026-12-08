import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';
import { PersonPicker, priorityBadge, slaLabel, statusBadge, useAutoCloseResolved } from '@/features/helpdesk/parts';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  addAttachments,
  addReply,
  addWatcher,
  agentsOf,
  assignTicket,
  canViewTicket,
  canWorkTicket,
  closeTicket,
  escalateTicket,
  fmtDate,
  fmtSize,
  personById,
  PRIORITIES,
  rateTicket,
  removeWatcher,
  reopenTicket,
  setPriority,
  setStatus,
  slaState,
  STATUSES,
  transferTicket,
  useHelpdeskConfig,
  useTickets,
} from '@/web/features/helpdesk/data/helpdesk-data';

const opt = (list) => list.map((x) => ({ value: x, label: x }));

function Heading({ children }) {
  const c = useColors();
  return <Text style={{ color: c.text, fontWeight: '800', fontSize: 15 }}>{children}</Text>;
}

/** One SLA clock box of the web ticket header (state on top, "<clock> · due <date>" below). */
function SlaBox({ state, extra = '', caption, due }) {
  const c = useColors();
  // Web slaTone: breached red, at risk orange, met primary, otherwise muted.
  const color =
    state === 'Breached' ? c.danger : state === 'At risk' ? c.warning : state === 'Met' ? c.primary : c.muted;
  return (
    <View
      style={{
        flex: 1,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 10,
        paddingVertical: 8,
        paddingHorizontal: 10,
        alignItems: 'center',
        gap: 2,
      }}>
      <Text style={{ color, fontWeight: '700', fontSize: 14, textAlign: 'center' }}>
        {state}
        {extra}
      </Text>
      <Muted style={{ fontSize: 11, textAlign: 'center' }}>
        {caption} · due {fmtDate(due)}
      </Muted>
    </View>
  );
}

/** One conversation message, or one line of activity. */
function Entry({ entry, mine }) {
  const c = useColors();
  if (entry.type !== 'reply' && entry.type !== 'internal')
    return (
      <Muted style={{ fontSize: 12 }}>
        • {entry.text} · {entry.by} · {fmtDate(entry.at)}
      </Muted>
    );
  const internal = entry.type === 'internal';
  return (
    <View
      style={{
        borderWidth: 1,
        borderRadius: 12,
        padding: 10,
        gap: 4,
        borderColor: internal ? c.gold : c.border,
        backgroundColor: mine ? c.mutedBg : 'transparent',
      }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <Text style={{ color: c.text, fontWeight: '700' }}>{entry.by}</Text>
        <Muted style={{ fontSize: 12 }}>{fmtDate(entry.at)}</Muted>
        {internal ? <Badge label="internal note" tone="warning" /> : null}
      </View>
      <Text style={{ color: c.text }}>{entry.text}</Text>
    </View>
  );
}

/** Ticket detail (web /helpdesk/tickets/$id): conversation, actions, people and files. */
export default function TicketScreen() {
  const { id } = useLocalSearchParams();
  const me = useCurrentUser();
  const cfg = useHelpdeskConfig();
  const t = useTickets().find((x) => x.id === String(id));
  const [message, setMessage] = useState('');
  const [internal, setInternal] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [note, setNote] = useState('');
  const [pick, setPick] = useState('');
  const [pick2, setPick2] = useState('');
  const [rating, setRating] = useState(5);
  useAutoCloseResolved();

  if (!t || !canViewTicket(me, t))
    return (
      <Page>
        <Header title="Ticket" />
        <Muted>{t ? `You are not part of ticket ${id}.` : `Ticket ${id} not found.`}</Muted>
      </Page>
    );

  const agent = canWorkTicket(me, t);
  const requester = me.id === t.requesterId || me.id === t.onBehalfOfId;
  // A department removed from Desk Settings must not break old tickets.
  const dept = cfg.departments.find((d) => d.id === t.departmentId) ?? {
    id: t.departmentId,
    name: t.departmentId,
    headId: '',
    categories: [],
  };
  const cat = dept.categories.find((c) => c.id === t.categoryId);
  const sla = slaLabel(t);
  const clock = slaState(t);
  const closed = t.status === 'Closed';
  const settled = t.status === 'Resolved' || closed;
  const timeline = t.timeline.filter((e) => e.type !== 'internal' || agent);
  // The dialogs share the pick / note fields: always open one clean.
  const open = (name, preset = '') => {
    setPick(preset);
    setPick2('');
    setNote('');
    setDialog(name);
  };
  const act = (result) => {
    if (result.ok) setDialog(null);
    Alert.alert('Helpdesk', result.message);
  };
  const attach = async () => {
    const result = await DocumentPicker.getDocumentAsync({ multiple: true });
    if (result.canceled) return;
    act(
      addAttachments(
        t.id,
        result.assets.map((a) => ({ name: a.name, size: a.size ?? 0, type: a.mimeType ?? '' })),
        me,
      ),
    );
  };
  const sheet = (name) => ({ visible: dialog === name, onClose: () => setDialog(null) });
  const actions = [
    agent && !closed && ['Assign', () => open('assign', t.assigneeId ?? '')],
    agent && !closed && ['Status', () => open('status')],
    agent && !closed && ['Transfer', () => open('transfer')],
    agent && !closed && t.status !== 'Resolved' && ['Resolve', () => open('resolve')],
    !closed && t.status !== 'Resolved' && t.priority !== 'Critical' && ['Escalate', () => open('escalate')],
    t.status === 'Resolved' && (requester || agent) && ['Confirm & close', () => act(closeTicket(t.id, me))],
    settled && (requester || agent) && ['Reopen', () => open('reopen')],
    settled && me.id === t.requesterId && !t.satisfaction && ['Rate resolution', () => open('rate')],
  ].filter(Boolean);

  return (
    <Page>
      <Header title={t.id} />
      <Card style={{ gap: 8 }}>
        <Muted style={{ fontSize: 12 }}>
          {t.id} · {t.channel}
          {t.emailThread ? ` · ${t.emailThread.from}` : ''}
        </Muted>
        <Heading>{t.subject}</Heading>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Badge label={t.status} tone={statusBadge(t.status)} />
          <Badge label={t.priority} tone={priorityBadge(t.priority)} />
          <Badge label={`${t.impact} impact`} tone="muted" />
          <Badge label={`${dept.name} · ${cat?.name ?? t.categoryId}`} tone="muted" />
          <Badge label={sla.label} tone={sla.tone} />
          {t.tags.map((x) => (
            <Badge key={x} label={`#${x}`} tone="muted" />
          ))}
          {t.reopenCount > 0 ? <Badge label={`reopened ×${t.reopenCount}`} tone="danger" /> : null}
        </View>
        {/* Web HelpdeskTicketDetailView: first-response and resolution SLA boxes. */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <SlaBox state={clock.response} caption="first response" due={t.firstResponseDue} />
          <SlaBox
            state={clock.resolve}
            extra={clock.resolve === 'On track' || clock.resolve === 'At risk' ? ` · ${clock.hoursLeft} h` : ''}
            caption="resolution"
            due={t.resolveDue}
          />
        </View>
      </Card>

      {actions.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {actions.map(([title, onPress]) => (
            <View key={title} style={{ minWidth: '47%', flexGrow: 1 }}>
              <Button title={title} variant="outline" onPress={onPress} />
            </View>
          ))}
        </View>
      ) : null}

      <Card style={{ gap: 6 }}>
        <Heading>{t.requesterName}</Heading>
        <Muted style={{ fontSize: 12 }}>
          {[t.requesterDept, fmtDate(t.createdAt)].filter(Boolean).join(' · ')}
          {t.onBehalfOfId ? ` (raised by ${personById(t.onBehalfOfId)?.name})` : ''}
        </Muted>
        <Muted>{t.description}</Muted>
        {t.related ? <Muted>Related {`${t.related.kind}: ${t.related.ref}`}</Muted> : null}
      </Card>

      <Card style={{ gap: 10 }}>
        <Heading>Conversation & activity</Heading>
        {timeline.map((e, i) => (
          <Entry key={e.id ?? i} entry={e} mine={e.byId === t.requesterId} />
        ))}
        {closed ? (
          <Muted>This ticket is closed. Reopen it if the issue persists.</Muted>
        ) : (
          <>
            <Field
              label={internal ? 'Internal note' : 'Reply'}
              value={message}
              onChangeText={setMessage}
              multiline
              style={{ minHeight: 80, textAlignVertical: 'top' }}
              placeholder={
                internal ? 'Visible to agents only…' : 'The requester, assignee and watchers are notified.'
              }
            />
            {agent ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Muted>Internal note</Muted>
                <Switch value={internal} onValueChange={setInternal} accessibilityLabel="Internal note" />
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button title="Attach" variant="outline" onPress={attach} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title={internal ? 'Add note' : 'Send reply'}
                  disabled={!message.trim()}
                  onPress={() => {
                    const result = addReply(t.id, me, message, internal);
                    if (result.ok) setMessage('');
                    act(result);
                  }}
                />
              </View>
            </View>
          </>
        )}
      </Card>

      {/* Web: the resolution and the requester's rating are each shown whenever they exist. */}
      {t.resolution || t.satisfaction ? (
        <Card style={{ gap: 6 }}>
          {t.resolution ? (
            <>
              <Heading>Resolution</Heading>
              <Muted>{t.resolution}</Muted>
            </>
          ) : null}
          {t.satisfaction ? (
            <>
              <Heading>
                Requester rating {'★'.repeat(t.satisfaction.rating)}
                {'☆'.repeat(Math.max(0, 5 - t.satisfaction.rating))}
              </Heading>
              {t.satisfaction.comment ? <Muted>{t.satisfaction.comment}</Muted> : null}
            </>
          ) : null}
        </Card>
      ) : null}

      <Card style={{ gap: 4 }}>
        <Heading>Properties</Heading>
        <Row label="Assignee" value={t.assigneeName ?? 'Unassigned'} />
        <Row label="Department" value={dept.name} />
        <Row label="Category" value={cat?.name ?? t.categoryId} />
        <Row label="Escalation owner" value={personById(dept.headId)?.name ?? '—'} />
        <Row label="Requester" value={`${t.requesterName} (${t.requesterId})`} />
        <Row label="Created" value={fmtDate(t.createdAt)} />
        <Row label="Last update" value={fmtDate(t.updatedAt)} />
        <Row label="First response" value={t.firstResponseAt ? fmtDate(t.firstResponseAt) : 'pending'} />
        <Row label="Resolved" value={t.resolvedAt ? fmtDate(t.resolvedAt) : '—'} />
        <Row label="Closed" value={t.closedAt ? fmtDate(t.closedAt) : '—'} />
        {agent && !closed ? (
          <Select label="Priority" value={t.priority} onChange={(v) => act(setPriority(t.id, v, me))} options={opt(PRIORITIES)} />
        ) : null}
      </Card>

      <Card style={{ gap: 8 }}>
        <Heading>People involved</Heading>
        <Muted>{t.requesterName} · requester</Muted>
        {t.assigneeName ? <Muted>{t.assigneeName} · assignee</Muted> : null}
        {t.watchers.map((w) => (
          <View key={w.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Muted>{w.name} · watcher</Muted>
            {!closed && (agent || w.id === me.id) ? (
              <Pressable
                onPress={() => act(removeWatcher(t.id, w.id, me))}
                hitSlop={8}
                accessibilityLabel={`Remove ${w.name}`}>
                <Muted>✕</Muted>
              </Pressable>
            ) : null}
          </View>
        ))}
        {closed ? null : (
          <PersonPicker
            label="Add a watcher"
            exclude={[t.requesterId, ...t.watchers.map((w) => w.id)]}
            onPick={(p) => act(addWatcher(t.id, p.id, me))}
          />
        )}
      </Card>

      <Card style={{ gap: 6 }}>
        <Heading>Attachments ({t.attachments.length})</Heading>
        {t.attachments.map((a, i) => (
          <Muted key={`${a.name}-${i}`}>
            {a.name} · {fmtSize(a.size)} · {a.addedBy} · {fmtDate(a.at)}
          </Muted>
        ))}
        {t.attachments.length ? null : <Muted>No files attached.</Muted>}
      </Card>

      <Sheet
        {...sheet('assign')}
        title="Assign ticket"
        hint={`Agents of ${dept.name} only. Use Transfer to move it to another department.`}
        action="Assign"
        disabled={!pick}
        onAction={() => act(assignTicket(t.id, pick, me, note))}>
        <Select
          label="Agent"
          value={pick}
          onChange={setPick}
          options={agentsOf(dept.id).map((a) => ({ value: a.id, label: `${a.name} · ${a.designation}` }))}
        />
        <Field label="Note for the new assignee (optional)" value={note} onChangeText={setNote} />
      </Sheet>
      <Sheet
        {...sheet('status')}
        title="Change status"
        hint="Waiting on Requester pauses the SLA clock. Resolving needs a resolution note (use Resolve)."
        action="Update"
        disabled={!pick}
        onAction={() => act(setStatus(t.id, pick, me, note))}>
        <Select
          label="New status"
          value={pick}
          onChange={setPick}
          options={opt(STATUSES.filter((s) => !['Resolved', 'Closed', 'Reopened', 'New'].includes(s)))}
        />
        <Field label="Note (optional)" value={note} onChangeText={setNote} />
      </Sheet>
      <Sheet
        {...sheet('resolve')}
        title="Resolve ticket"
        hint={`The requester is asked to confirm and close (auto-closes after ${cfg.autoCloseDays} days).`}
        action="Mark resolved"
        disabled={!note.trim()}
        onAction={() => act(setStatus(t.id, 'Resolved', me, note))}>
        <Field
          label="Resolution *"
          value={note}
          onChangeText={setNote}
          multiline
          placeholder="What was done, root cause, references…"
        />
      </Sheet>
      <Sheet
        {...sheet('transfer')}
        title="Transfer to another department"
        hint="The ticket is re-routed to the target category's default owner."
        action="Transfer"
        disabled={!pick || !pick2 || !note.trim()}
        onAction={() => act(transferTicket(t.id, pick, pick2, me, note))}>
        <Select
          label="Department"
          value={pick}
          onChange={(v) => {
            setPick(v);
            setPick2('');
          }}
          options={cfg.departments.filter((d) => d.id !== dept.id).map((d) => ({ value: d.id, label: d.name }))}
        />
        {pick ? (
          <Select
            label="Category"
            value={pick2}
            onChange={setPick2}
            options={(cfg.departments.find((d) => d.id === pick)?.categories ?? []).map((c) => ({
              value: c.id,
              label: c.name,
            }))}
          />
        ) : null}
        <Field label="Reason for transfer *" value={note} onChangeText={setNote} />
      </Sheet>
      <Sheet
        {...sheet('escalate')}
        title="Escalate"
        hint={`Raises priority one level, recalculates the SLA and adds ${personById(dept.headId)?.name} (${dept.name} head) as a watcher.`}
        action="Escalate"
        disabled={!note.trim()}
        onAction={() => act(escalateTicket(t.id, me, note))}>
        <Field label="Why does this need escalation? *" value={note} onChangeText={setNote} multiline />
      </Sheet>
      <Sheet
        {...sheet('reopen')}
        title="Reopen ticket"
        action="Reopen"
        disabled={!note.trim()}
        onAction={() => act(reopenTicket(t.id, me, note))}>
        <Field label="Why is it being reopened? *" value={note} onChangeText={setNote} multiline />
      </Sheet>
      <Sheet
        {...sheet('rate')}
        title="Rate the resolution"
        action="Submit rating"
        onAction={() => act(rateTicket(t.id, me, rating, note))}>
        <Select
          label="Rating"
          value={rating}
          onChange={setRating}
          options={[5, 4, 3, 2, 1].map((n) => ({ value: n, label: `${'★'.repeat(n)}${'☆'.repeat(5 - n)}` }))}
        />
        <Field label="Comment (optional)" value={note} onChangeText={setNote} />
      </Sheet>
    </Page>
  );
}
