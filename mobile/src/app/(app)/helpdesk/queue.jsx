import { useState } from 'react';
import { TicketCard, TicketList, useAutoCloseResolved } from '@/features/helpdesk/parts';
import { Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { SectionHeader } from '@/ui/dashboard';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  agentDepartments,
  canViewTicket,
  isHelpdeskAdmin,
  OPEN_STATUSES,
  slaState,
  useHelpdeskConfig,
  useTickets,
} from '@/web/features/helpdesk/data/helpdesk-data';

/** Team Queue (web /helpdesk/queue): an agent's work, by bucket. */
export default function QueueScreen() {
  const me = useCurrentUser();
  const cfg = useHelpdeskConfig();
  const all = useTickets();
  useAutoCloseResolved();
  const [bucket, setBucket] = useState('mine');
  const depts = isHelpdeskAdmin(me) ? cfg.departments : agentDepartments(me);
  const open = all.filter(
    (t) =>
      depts.some((d) => d.id === t.departmentId) && canViewTicket(me, t) && OPEN_STATUSES.includes(t.status),
  );
  const buckets = [
    { key: 'mine', label: 'Assigned to me', rows: open.filter((t) => t.assigneeId === me.id) },
    { key: 'new', label: 'New / unassigned', rows: open.filter((t) => t.status === 'New' || !t.assigneeId) },
    { key: 'breached', label: 'SLA breached', rows: open.filter((t) => slaState(t).resolve === 'Breached') },
    { key: 'risk', label: 'At risk', rows: open.filter((t) => slaState(t).resolve === 'At risk') },
    { key: 'waiting', label: 'Waiting on requester', rows: open.filter((t) => t.status === 'Waiting on Requester') },
    { key: 'reopened', label: 'Reopened', rows: open.filter((t) => t.status === 'Reopened') },
  ];
  const current = buckets.find((b) => b.key === bucket) ?? buckets[0];
  const oldest = [...open].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)).slice(0, 6);

  return (
    <Page>
      <Header title="Team Queue" />
      {depts.length === 0 ? (
        <Muted>You are not an agent of any service department.</Muted>
      ) : (
        <>
          <Muted>{depts.map((d) => d.name).join(' · ')} — work the queue oldest-breach first.</Muted>
          <ChipRow
            value={bucket}
            onChange={setBucket}
            options={buckets.map((b) => ({ value: b.key, label: `${b.label} (${b.rows.length})` }))}
          />
          <TicketList tickets={current.rows} emptyText={`Nothing in "${current.label}".`} />
          <SectionHeader title="Oldest open tickets in your departments" />
          {oldest.map((t) => (
            <TicketCard key={t.id} ticket={t} />
          ))}
          {oldest.length ? null : <Muted>No open tickets.</Muted>}
        </>
      )}
    </Page>
  );
}
