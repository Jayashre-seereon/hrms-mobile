import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { AppraisalApprovals } from '@/features/performance/appraisals/AppraisalApprovals';
import { Box, Empty, Heading, Txt } from '@/features/performance/parts';
import { ReviewsGate, useReviewTeam } from '@/features/performance/reviews/reviewTeam';
import { TeamReviewForms } from '@/features/performance/reviews/TeamReviewForms';
import { Button, Muted } from '@/ui/components';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { REVIEW_CYCLE_ROWS } from '@/web/features/performance/data/performance-data';

const href = (...parts) => `/team-reviews/${parts.map(encodeURIComponent).join('/')}`;

function TeamReviews() {
  const router = useRouter();
  const { me, reviews, delegated, teamIds, teamReviews, members } = useReviewTeam();
  const startReview = () => router.push('/team-reviews/new');

  return (
    <Page>
      <Header title="Team Reviews" />
      <Muted>Run review cycles and record performance reviews for the people reporting to you.</Muted>
      <Button title="+ New detailed review" onPress={startReview} />

      <AppraisalApprovals
        step="Manager"
        filter={(a) => teamIds.has(a.empId) || a.managerId === me.id}
        onReview={(a) => router.push(href('approval', a.id))}
      />
      <TeamReviewForms teamIds={[...teamIds]} onOpen={(r) => router.push(href('form', r.id))} />

      {delegated.length > 0 ? (
        <Box tone="gold">
          <Txt>
            <Txt bold>Substitute access:</Txt> you are covering{' '}
            {delegated.map((d) => `${d.manager} (${d.scope}, until ${d.to})`).join(', ')}.
          </Txt>
        </Box>
      ) : null}

      <Box tone="primary">
        <Txt small>
          <Txt bold small>
            Visibility:
          </Txt>{' '}
          completed reviews are visible to HR and administrators. Private remarks stay HR-only; when you tick “share
          with employee”, the employee reads the feedback on My Appraisal and acknowledges it.
        </Txt>
      </Box>

      <Heading title="Active review cycles" icon="repeat-outline" />
      {REVIEW_CYCLE_ROWS.filter((c) => c.status !== 'Inactive').map((c) => {
        const done = [...teamIds].filter((id) =>
          reviews.some((r) => r.empId === id && r.cycle === c.name && r.status === 'Completed'),
        ).length;
        const pending = teamIds.size - done;
        return (
          <ItemCard
            key={c.id}
            title={c.name}
            badge={<Badge label={`${pending} pending`} tone={pending === 0 ? 'success' : 'warning'} />}
            lines={[`Frequency: ${c.frequency}`, `Reviewed: ${done} / ${teamIds.size}`]}>
            <Button title="Start review" variant="outline" onPress={startReview} />
          </ItemCard>
        );
      })}

      <Heading title={`My team (${teamIds.size})`} icon="people-outline" />
      {members.map((e) => (
        <ItemCard
          key={e.id}
          title={e.name}
          lines={[
            e.id,
            `Designation: ${e.role}`,
            `Department: ${e.dept}`,
            `Branch: ${e.branch}`,
            `Reviews: ${reviews.filter((r) => r.empId === e.id).length}`,
          ]}
        />
      ))}

      <Heading title="Review cycles I run" icon="list-outline" />
      {teamReviews.map((r) => (
        <ItemCard
          key={r.id}
          title={r.employee}
          badge={<Badge label={r.status} tone={r.status === 'Completed' ? 'success' : 'warning'} />}
          lines={[
            `${r.id} · ${r.date}`,
            `${r.basis ?? 'Performance review'} · ${r.cycle}`,
            `Overall: ${r.overallScore != null ? `${r.overallScore}/5` : '—'}${r.rating ? ` · ${r.rating}` : ''}`,
            `Recommendation: ${r.recommendation ?? '—'}`,
            r.employeeAck ? `Acknowledged ${r.employeeAck.on}` : null,
          ]}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Button title="View" variant="outline" onPress={() => router.push(href(r.id))} />
            </View>
            {r.status !== 'Completed' ? (
              <View style={{ flex: 1 }}>
                <Button
                  title="Continue"
                  onPress={() => router.push(`/team-reviews/new?id=${encodeURIComponent(r.id)}`)}
                />
              </View>
            ) : null}
          </View>
        </ItemCard>
      ))}
      {teamReviews.length === 0 ? <Empty>No reviews yet for your team.</Empty> : null}
    </Page>
  );
}

/** Team Reviews (web /emp/reviews). */
export default function TeamReviewsScreen() {
  return (
    <ReviewsGate title="Team Reviews">
      <TeamReviews />
    </ReviewsGate>
  );
}
