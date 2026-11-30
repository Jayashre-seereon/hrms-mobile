import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { getGrievanceRouting } from '@/api/admin/grievances';
import { Header, ItemCard, QueryList } from '@/ui/kit';
/** Grievance routing & SLA table: GET /grievances/routing. */
export default function GrievanceRoutingScreen() {
  const q = useQuery({ queryKey: ['admin', 'grievance-routing'], queryFn: getGrievanceRouting });
  return (
    <View style={{ flex: 1 }}>
      <Header title="Routing & SLA" />
      <QueryList
        query={q}
        empty="No routing rules."
        renderItem={(r) => (
          <ItemCard
            title={r.category}
            lines={[
              r.committee,
              r.owner_name ? `Owner: ${r.owner_name}` : null,
              `Acknowledge in ${r.ack_days} day(s) · resolve in ${r.resolve_days} day(s)`,
            ]}
          />
        )}
      />
    </View>
  );
}
