import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { DeskMenuRow, TicketCard, useAutoCloseResolved } from '@/features/helpdesk/parts';
import { BarList, StackedBarList } from '@/ui/charts';
import { Button, Card, Muted } from '@/ui/components';
import { SectionHeader, StatTile } from '@/ui/dashboard';
import { Header, MenuRow, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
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

const FLOW = ['New', 'Assigned', 'In Progress', 'Waiting on Requester', 'Reopened', 'Resolved', 'Closed'];

function Panel({ title, subtitle, children }) {
  const c = useColors();
  return (
    <Card style={{ gap: 10 }}>
      <View>
        <Text style={{ color: c.text, fontWeight: '800', fontSize: 15 }}>{title}</Text>
        {subtitle ? <Muted style={{ fontSize: 12 }}>{subtitle}</Muted> : null}
      </View>
      {children}
    </Card>
  );
}

/** Service Desk (web /helpdesk). */
export default function HelpdeskScreen() {
  const router = useRouter();
  const me = useCurrentUser();
  const tickets = useTickets();
  const cfg = useHelpdeskConfig();
  useAutoCloseResolved();
  const depts = agentDepartments(me);
  const admin = isHelpdeskAdmin(me);
  const staff = admin || depts.length > 0;
  // Web HelpdeskShell menu badges: my open tickets (raised or watched) and my departments' open queue.
  const myOpen = tickets.filter(
    (t) => (t.requesterId === me.id || t.watchers.some((w) => w.id === me.id)) && OPEN_STATUSES.includes(t.status),
  ).length;
  const queueOpen = tickets.filter(
    (t) => depts.some((d) => d.id === t.departmentId) && OPEN_STATUSES.includes(t.status) && canViewTicket(me, t),
  ).length;
  const mine = tickets.filter(
    (t) => t.requesterId === me.id || t.watchers.some((w) => w.id === me.id) || t.onBehalfOfId === me.id,
  );
  // Admins see the desk, agents their departments, everyone else their own tickets.
  const scope = (
    admin ? tickets : depts.length ? tickets.filter((t) => depts.some((d) => d.id === t.departmentId)) : mine
  ).filter((t) => canViewTicket(me, t));
  const open = scope.filter((t) => OPEN_STATUSES.includes(t.status));
  const breached = open.filter((t) => slaState(t).resolve === 'Breached');
  const resolved = scope.filter((t) => t.status === 'Resolved' || t.status === 'Closed');
  const avgHours = resolved.length
    ? Math.round(
        resolved.reduce(
          (s, t) => s + (+new Date(t.resolvedAt ?? t.closedAt ?? t.updatedAt) - +new Date(t.createdAt)) / 3600000,
          0,
        ) / resolved.length,
      )
    : 0;
  const rated = scope.filter((t) => t.satisfaction);
  const csat = rated.length
    ? (rated.reduce((s, t) => s + (t.satisfaction?.rating ?? 0), 0) / rated.length).toFixed(1)
    : '—';
  const listHref = staff ? '/helpdesk/queue' : '/helpdesk/tickets';
  const allHref = staff ? '/helpdesk/all' : '/helpdesk/tickets';
  const openIn = (id) => scope.filter((t) => t.departmentId === id && OPEN_STATUSES.includes(t.status)).length;
  const recent = [...mine].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).slice(0, 5);

  return (
    <Page>
      <Header title="Service Desk" />
      <Muted>
        Raise a request with the right department. Every ticket carries an SLA clock, an owner and a conversation trail.
      </Muted>
      <Button title="Raise a Ticket" onPress={() => router.push('/helpdesk/new')} />
      <Card style={{ gap: 0, paddingVertical: 0 }}>
        <DeskMenuRow
          icon="ticket-outline"
          label="My Tickets"
          count={myOpen}
          onPress={() => router.push('/helpdesk/tickets')}
        />
        {staff ? (
          <>
            <DeskMenuRow
              icon="file-tray-full-outline"
              label="Team Queue"
              count={queueOpen}
              onPress={() => router.push('/helpdesk/queue')}
            />
            <MenuRow icon="people-outline" label="All Tickets" onPress={() => router.push('/helpdesk/all')} />
          </>
        ) : null}
        <MenuRow icon="book-outline" label="Service Catalogue" onPress={() => router.push('/helpdesk/catalog')} />
        {admin ? (
          <MenuRow icon="settings-outline" label="Desk Settings" onPress={() => router.push('/helpdesk/settings')} />
        ) : null}
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <StatTile
          icon="ticket-outline"
          label={staff ? 'Open in scope' : 'My open tickets'}
          value={open.length}
          hint={`${scope.length} total`}
          tone="primary"
          onPress={() => router.push(listHref)}
        />
        <StatTile
          icon="timer-outline"
          label="SLA breached"
          value={breached.length}
          hint={breached.length ? 'needs attention' : 'all within SLA'}
          tone={breached.length ? 'danger' : 'primary'}
          onPress={() => router.push(listHref)}
        />
        <StatTile
          icon="file-tray-outline"
          label="Avg. resolution"
          value={avgHours ? `${avgHours} h` : '—'}
          hint={`${resolved.length} resolved`}
          tone="info"
          onPress={() => router.push(allHref)}
        />
        <StatTile
          icon="star-outline"
          label="CSAT"
          value={csat}
          hint={`${rated.length} rating${rated.length === 1 ? '' : 's'}`}
          tone="gold"
          onPress={() => router.push(allHref)}
        />
      </View>

      <Panel title="Tickets by service department" subtitle={admin ? 'Across the desk' : 'In your view'}>
        <StackedBarList
          data={cfg.departments.map((d) => ({
            name: d.name,
            Open: openIn(d.id),
            Resolved: scope.filter((t) => t.departmentId === d.id && !OPEN_STATUSES.includes(t.status)).length,
          }))}
          keys={[
            { key: 'Open', label: 'Open' },
            { key: 'Resolved', label: 'Resolved' },
          ]}
          empty="No tickets yet."
        />
      </Panel>
      <Panel title="Status distribution" subtitle={admin ? 'Whole desk' : depts.length ? 'Your departments' : 'Your tickets'}>
        <BarList
          data={FLOW.map((s) => ({ name: s, value: scope.filter((t) => t.status === s).length })).filter((d) => d.value)}
          empty="No tickets yet."
        />
      </Panel>
      <Panel title="Open tickets by priority" subtitle="Drives the SLA clock">
        <BarList
          data={['Critical', 'High', 'Medium', 'Low']
            .map((p) => ({ name: p, value: open.filter((t) => t.priority === p).length }))
            .filter((d) => d.value)}
          empty="No open tickets."
        />
      </Panel>

      <SectionHeader title="My recent tickets" action="View all" onAction={() => router.push('/helpdesk/tickets')} />
      {recent.map((t) => (
        <TicketCard key={t.id} ticket={t} />
      ))}
      {recent.length ? null : <Muted>You have not raised any tickets yet.</Muted>}

      <SectionHeader title="Service departments" />
      <Card style={{ gap: 0, paddingVertical: 0 }}>
        {cfg.departments.map((d) => (
          <MenuRow
            key={d.id}
            icon="business-outline"
            label={d.name}
            // Web HelpdeskHomeView: the department's description, then its open count and hours.
            hint={[d.description, `${openIn(d.id)} open · ${d.businessHours}`].filter(Boolean).join('\n')}
            onPress={() => router.push({ pathname: '/helpdesk/new', params: { dept: d.id } })}
          />
        ))}
      </Card>
    </Page>
  );
}
