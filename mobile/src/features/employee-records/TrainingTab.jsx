import { Muted } from '@/ui/components';
import { Badge, ItemCard } from '@/ui/kit';
import { Heading } from './parts';

const tone = (s) => (s === 'Completed' ? 'primary' : s === 'Ongoing' ? 'warning' : 'muted');

/** Web "Training" tab. */
export default function TrainingTab({ record }) {
  const rows = record.p.training;
  return (
    <>
      <Heading>Training & Certifications</Heading>
      {rows.length === 0 ? <Muted>No training on record.</Muted> : null}
      {rows.map((t) => (
        <ItemCard
          key={`${t.title}-${t.from}`}
          title={t.title}
          badge={<Badge label={t.status} tone={tone(t.status)} />}
          lines={[`${t.type} · Trainer ${t.trainer}`, `${t.from} → ${t.to}`, `Score ${t.score}`]}
        />
      ))}
    </>
  );
}
