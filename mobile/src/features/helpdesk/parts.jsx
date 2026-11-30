import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Field, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, ItemCard, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  allPeople,
  fmtDate,
  PRIORITIES,
  slaState,
  STATUSES,
  useHelpdeskConfig,
} from '@/web/features/helpdesk/data/helpdesk-data';

/** Same colour meaning as the web's priority / status badges. */
export const priorityBadge = (p) => ({ Critical: 'danger', High: 'warning', Medium: 'primary', Low: 'muted' })[p];
export const statusBadge = (s) =>
  ({
    New: 'warning',
    'Waiting on Requester': 'warning',
    Reopened: 'danger',
    Resolved: 'success',
    Closed: 'muted',
  })[s] ?? 'primary';

export function slaLabel(t) {
  const s = slaState(t);
  const label =
    s.resolve === 'Met'
      ? 'SLA met'
      : s.resolve === 'Paused'
        ? 'SLA paused'
        : s.resolve === 'Breached'
          ? `Breached ${-s.hoursLeft} h ago`
          : `${s.hoursLeft} h left`;
  return { label, tone: s.resolve === 'Breached' ? 'danger' : s.resolve === 'At risk' ? 'warning' : 'muted' };
}

export const ticketHref = (id) => `/helpdesk/${encodeURIComponent(id)}`;

export function TicketCard({ ticket: t }) {
  const router = useRouter();
  const cfg = useHelpdeskConfig();
  const dept = cfg.departments.find((d) => d.id === t.departmentId);
  const sla = slaLabel(t);
  return (
    <ItemCard
      title={t.subject}
      badge={<Badge label={t.status} tone={statusBadge(t.status)} />}
      lines={[
        `${t.id} · ${dept?.name ?? t.departmentId} · ${dept?.categories.find((c) => c.id === t.categoryId)?.name ?? t.categoryId}`,
        `${t.requesterName} → ${t.assigneeName ?? 'Unassigned'}`,
        `Updated ${fmtDate(t.updatedAt)}`,
      ]}
      onPress={() => router.push(ticketHref(t.id))}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
        <Badge label={t.priority} tone={priorityBadge(t.priority)} />
        <Badge label={sla.label} tone={sla.tone} />
      </View>
    </ItemCard>
  );
}

/** The web TicketTable: search, status / priority / department filters, newest update first. */
export function TicketList({ tickets, emptyText = 'No tickets.' }) {
  const cfg = useHelpdeskConfig();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('open');
  const [priority, setPriority] = useState('all');
  const [dept, setDept] = useState('all');
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return tickets
      .filter((t) => {
        if (
          needle &&
          !`${t.id} ${t.subject} ${t.requesterName} ${t.assigneeName ?? ''} ${t.tags.join(' ')}`
            .toLowerCase()
            .includes(needle)
        )
          return false;
        if (status === 'open' && (t.status === 'Closed' || t.status === 'Resolved')) return false;
        if (status !== 'all' && status !== 'open' && t.status !== status) return false;
        if (priority !== 'all' && t.priority !== priority) return false;
        return dept === 'all' || t.departmentId === dept;
      })
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }, [tickets, q, status, priority, dept]);

  return (
    <>
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Id, subject, people, tags…" />
      <ChipRow
        value={status}
        onChange={setStatus}
        options={[
          { value: 'open', label: 'Open' },
          { value: 'all', label: 'All' },
          ...STATUSES.map((s) => ({ value: s, label: s })),
        ]}
      />
      <Select
        label="Priority"
        value={priority}
        onChange={setPriority}
        options={[{ value: 'all', label: 'All priorities' }, ...PRIORITIES.map((p) => ({ value: p, label: p }))]}
      />
      <Select
        label="Department"
        value={dept}
        onChange={setDept}
        options={[
          { value: 'all', label: 'All departments' },
          ...cfg.departments.map((d) => ({ value: d.id, label: d.name })),
        ]}
      />
      <Muted>
        {rows.length} of {tickets.length}
      </Muted>
      {rows.map((t) => (
        <TicketCard key={t.id} ticket={t} />
      ))}
      {rows.length ? null : <Muted>{emptyText}</Muted>}
    </>
  );
}

/** Searchable person picker (requester on behalf of, watchers). */
export function PersonPicker({ label, exclude = [], onPick, placeholder = 'Search people…' }) {
  const c = useColors();
  const [q, setQ] = useState('');
  const people = useMemo(() => allPeople(), []);
  const hits =
    q.trim().length < 2
      ? []
      : people
          .filter(
            (p) =>
              !exclude.includes(p.id) &&
              `${p.name} ${p.id} ${p.dept} ${p.email}`.toLowerCase().includes(q.trim().toLowerCase()),
          )
          .slice(0, 6);
  return (
    <View style={{ gap: 6 }}>
      <Field label={label} value={q} onChangeText={setQ} placeholder={placeholder} />
      {hits.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => {
            onPick(p);
            setQ('');
          }}
          style={{ borderWidth: 1, borderColor: c.border, backgroundColor: c.card, borderRadius: 10, padding: 10 }}>
          <Text style={{ color: c.text, fontWeight: '600' }}>{p.name}</Text>
          <Muted style={{ fontSize: 12 }}>
            {p.designation} · {p.dept}
          </Muted>
        </Pressable>
      ))}
    </View>
  );
}
