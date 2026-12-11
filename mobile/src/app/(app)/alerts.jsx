import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { getMyNotifications, markNotificationRead } from '@/api/notifications';
import { Button } from '@/ui/components';
import { Badge, Header, ItemCard, QueryList } from '@/ui/kit';

const when = (at) =>
  new Date(at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

/** Where a notification leads, by what it is about. */
const ROUTES = {
  promotion: '/movements',
  attendance_regularisation: '/attendance/regularisation',
  attendance_record: '/attendance',
};

/** Alerts (web top-bar bell): GET /attendance/notifications. Opening one marks it read. */
export default function AlertsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['notifications'], queryFn: () => getMyNotifications() });
  const read = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <>
      <Header title="Alerts" />
      <QueryList
        query={query}
        empty="No alerts yet."
        renderItem={(n) => {
          const href = ROUTES[n.ref_type];
          return (
            <ItemCard
              title={n.title}
              badge={n.read ? null : <Badge label="New" tone="warning" />}
              lines={[n.message, when(n.created_at)]}
              onPress={() => {
                if (!n.read) read.mutate(n.id);
                if (href) router.push(href);
              }}
            />
          );
        }}
        header={<Button title="Notices & circulars" variant="outline" onPress={() => router.push('/notices')} />}
      />
    </>
  );
}
