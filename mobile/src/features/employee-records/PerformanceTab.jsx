import { View } from 'react-native';
import { Muted } from '@/ui/components';
import { Badge, ItemCard } from '@/ui/kit';
import { Heading, Meter, StatGrid } from './parts';

/** Web "Performance" tab. */
export default function PerformanceTab({ record }) {
  const perf = record.p.performance;
  return (
    <>
      <StatGrid
        items={[
          { icon: 'ribbon-outline', label: 'Overall Rating', value: perf.overallRating },
          { icon: 'calendar-outline', label: 'Last Review', value: perf.lastReview },
          { icon: 'calendar-outline', label: 'Next Review', value: perf.nextReview },
        ]}
      />

      <Heading>Performance Indicators</Heading>
      {perf.indicators.map((i) => (
        <ItemCard key={i.name} title={i.name} lines={[i.category, `Target ${i.target} · Actual ${i.actual}`]}>
          <View style={{ marginTop: 6 }}>
            <Meter label="Attainment" right={`${i.attainment}%`} percent={Math.min(i.attainment, 100)} />
          </View>
        </ItemCard>
      ))}

      <Heading>Goals</Heading>
      {perf.goals.map((g) => (
        <ItemCard
          key={g.title}
          title={g.title}
          badge={<Badge label={g.status} tone={g.status === 'At Risk' ? 'danger' : 'primary'} />}
          lines={[`${g.type} · Due ${g.due}`]}>
          <View style={{ marginTop: 6 }}>
            <Meter label="Progress" right={`${g.progress}%`} percent={g.progress} />
          </View>
        </ItemCard>
      ))}

      <Heading>Review History</Heading>
      {perf.reviews.length === 0 ? <Muted>No reviews on record.</Muted> : null}
      {perf.reviews.map((r) => (
        <ItemCard
          key={r.cycle}
          title={r.cycle}
          badge={<Badge label={r.status} tone={r.status === 'Completed' ? 'primary' : 'muted'} />}
          lines={[`${r.reviewer} · ${r.date}`, `Rating ${r.rating}`, r.remarks]}
        />
      ))}
    </>
  );
}
