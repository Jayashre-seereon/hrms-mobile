import { TicketList, useAutoCloseResolved } from '@/features/helpdesk/parts';
import { Muted } from '@/ui/components';
import { ExportBar } from '@/ui/ExportBar';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  agentDepartments,
  canViewTicket,
  isHelpdeskAdmin,
  slaState,
  useHelpdeskConfig,
  useTickets,
} from '@/web/features/helpdesk/data/helpdesk-data';

const COLUMNS = [
  'Ticket',
  'Subject',
  'Department',
  'Category',
  'Priority',
  'Impact',
  'Status',
  'Requester',
  'Assignee',
  'Created',
  'Resolved',
  'SLA',
  'Rating',
];

/** All Tickets (web /helpdesk/all): the full register, for agents and desk admins. */
export default function AllTicketsScreen() {
  const me = useCurrentUser();
  const cfg = useHelpdeskConfig();
  const all = useTickets();
  useAutoCloseResolved();
  const admin = isHelpdeskAdmin(me);
  const depts = admin ? cfg.departments : agentDepartments(me);
  // Confidential (grievance) tickets only for the people allowed to see them.
  const rows = all.filter((t) => depts.some((d) => d.id === t.departmentId) && canViewTicket(me, t));
  const register = () => ({
    name: 'helpdesk-tickets',
    title: 'Helpdesk Ticket Register',
    columns: COLUMNS,
    rows: rows.map((t) => [
      t.id,
      t.subject,
      cfg.departments.find((d) => d.id === t.departmentId)?.name ?? t.departmentId,
      t.categoryId,
      t.priority,
      t.impact,
      t.status,
      t.requesterName,
      t.assigneeName ?? '',
      t.createdAt,
      t.resolvedAt ?? '',
      slaState(t).resolve,
      t.satisfaction?.rating ?? '',
    ]),
  });

  return (
    <Page>
      <Header title="All Tickets" />
      {!admin && depts.length === 0 ? (
        <Muted>Only agents and desk admins can view all tickets.</Muted>
      ) : (
        <>
          <Muted>{admin ? 'Whole desk' : depts.map((d) => d.name).join(' · ')} · full register with SLA state.</Muted>
          <ExportBar formats={['csv']} getData={register} disabled={!rows.length} />
          <TicketList tickets={rows} />
        </>
      )}
    </Page>
  );
}
