import { useRouter } from 'expo-router';
import { TicketList, useAutoCloseResolved } from '@/features/helpdesk/parts';
import { Button, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useTickets } from '@/web/features/helpdesk/data/helpdesk-data';

/** My Tickets (web /helpdesk/tickets). */
export default function MyTicketsScreen() {
  const router = useRouter();
  const me = useCurrentUser();
  useAutoCloseResolved();
  const tickets = useTickets().filter(
    (t) => t.requesterId === me.id || t.onBehalfOfId === me.id || t.watchers.some((w) => w.id === me.id),
  );
  return (
    <Page>
      <Header title="My Helpdesk Tickets" />
      <Muted>Requests you raised, raised on your behalf, or are watching.</Muted>
      <Button title="Raise a Ticket" onPress={() => router.push('/helpdesk/new')} />
      <TicketList tickets={tickets} emptyText="No tickets yet — raise one to reach the right department." />
    </Page>
  );
}
