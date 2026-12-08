import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Field, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, ItemCard, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  allPeople,
  autoCloseResolved,
  fmtDate,
  PRIORITIES,
  slaState,
  STATUSES,
  useHelpdeskConfig,
  useTickets,
} from '@/web/features/helpdesk/data/helpdesk-data';

/**
 * Web HelpdeskShell: Resolved tickets past the desk's auto-close window are closed whenever the desk is opened
 * (no background job in the UI build). Call it in every screen that shows tickets.
 */
export function useAutoCloseResolved() {
  const cfg = useHelpdeskConfig();
  const tickets = useTickets();
  useEffect(() => {
    autoCloseResolved(cfg);
  }, [cfg, tickets]);
}

/** A desk menu row with the web HelpdeskShell's open-count badge (shown when the count is above 0). */
export function DeskMenuRow({ icon, label, count, onPress }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count} open` : label}
      style={({ pressed }) => [styles.menuRow, { borderBottomColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
      <Ionicons name={icon} size={22} color={c.primary} />
      <Text style={{ color: c.text, fontSize: 15, fontWeight: '500', flex: 1 }}>{label}</Text>
      {count ? <Badge label={String(count)} tone="primary" /> : null}
      <Ionicons name="chevron-forward" size={18} color={c.muted} />
    </Pressable>
  );
}

/** Small icon + number (web TicketTable: paperclip / people counts under the ticket id). */
function IconCount({ icon, n, label }) {
  const c = useColors();
  return (
    <View
      accessible
      accessibilityLabel={`${n} ${label}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <Ionicons name={icon} size={13} color={c.muted} />
      <Muted style={{ fontSize: 12 }}>{n}</Muted>
    </View>
  );
}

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
  const files = t.attachments?.length ?? 0;
  const watchers = t.watchers?.length ?? 0;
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
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6 }}>
        <Badge label={t.priority} tone={priorityBadge(t.priority)} />
        <Badge label={sla.label} tone={sla.tone} />
        {/* Web TicketTable row: attachment and watcher counts, and the channel when it is not the portal. */}
        {files > 0 ? <IconCount icon="attach-outline" n={files} label={files === 1 ? 'attachment' : 'attachments'} /> : null}
        {watchers > 0 ? <IconCount icon="people-outline" n={watchers} label={watchers === 1 ? 'watcher' : 'watchers'} /> : null}
        {t.channel && t.channel !== 'Portal' ? <Badge label={t.channel} tone="muted" /> : null}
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

/** Same row as the kit's MenuRow. */
const styles = StyleSheet.create({
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
