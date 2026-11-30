// Review history split into quarterly and annual reviews (web ReviewForms.jsx ReviewHistory).
import { Button, Card, Muted } from '@/ui/components';
import { ItemCard } from '@/ui/kit';
import {
  reviewTone,
  useEvalParams,
  useReviews,
  weightedRating,
} from '@/web/features/performance/data/performance-config';
import { Heading, ToneBadge } from '../parts';

export function ReviewHistory({ empId, who, onOpen }) {
  const rows = useReviews().filter((r) => r.empId === empId);
  const params = useEvalParams();
  const section = (kind, title) => {
    const list = rows.filter((r) => r.kind === kind);
    return (
      <>
        <Heading title={`${title} (${list.length})`} icon="time-outline" />
        {list.length === 0 ? (
          <Card>
            <Muted style={{ textAlign: 'center' }}>No {title.toLowerCase()} yet.</Muted>
          </Card>
        ) : null}
        {list.map((r) => (
          <ItemCard
            key={r.id}
            title={r.cycle}
            badge={<ToneBadge label={r.status} cls={reviewTone(r.status)} />}
            lines={[
              `Self ${weightedRating(r.ratings, params, 'self') ?? '—'} · Manager ${weightedRating(r.ratings, params, 'manager') ?? '—'} · Final ${r.hr.calibratedRating ?? '—'}`,
              `Recommendation: ${r.manager.recommendation || '—'}${r.hr.finalHikePct ? ` · ${r.hr.finalHikePct} % hike` : ''}${r.manager.promotion ? ' · promotion' : ''}`,
            ]}>
            <Button
              title={r.status === 'Open' && who === 'self' ? 'Fill form' : 'Open'}
              variant="outline"
              onPress={() => onOpen(r)}
            />
          </ItemCard>
        ))}
      </>
    );
  };
  return (
    <>
      {section('Quarterly review', 'Quarterly reviews')}
      {section('Annual appraisal', 'Annual reviews')}
    </>
  );
}
