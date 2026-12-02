import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Button, Muted } from '@/ui/components';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { hrefForWeb } from '@/features/nav/web-links';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { markAlertsRead, useMyAlerts } from '@/web/features/communications/data/employee-alerts';

const when = (at) =>
  new Date(at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

/** The web's Alerts bell, as a screen. Alerts count as read once you leave it, like closing the web menu. */
export default function AlertsScreen() {
  const router = useRouter();
  const me = useCurrentUser();
  const alerts = useMyAlerts(me.id);
  const unread = useRef(false);
  useEffect(() => {
    unread.current = alerts.some((a) => !a.read);
  }, [alerts]);
  useEffect(
    () => () => {
      if (unread.current) markAlertsRead(me.id);
    },
    [me.id],
  );

  return (
    <Page>
      <Header title="Alerts" />
      {alerts.map((a) => {
        const href = hrefForWeb(a.to);
        return (
          <ItemCard
            key={a.id}
            title={a.title}
            badge={a.read ? null : <Badge label="New" tone="warning" />}
            lines={[a.body, when(a.at)]}
            onPress={href ? () => router.push(href) : undefined}
          />
        );
      })}
      {alerts.length ? null : <Muted>No alerts yet.</Muted>}
      <Button title="Company notices" variant="outline" onPress={() => router.push('/notices')} />
    </Page>
  );
}
