import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Body, Buttons, Heading, Wrap } from '@/features/projects/parts';
import { Button, Card, Muted } from '@/ui/components';
import { Badge, ItemCard } from '@/ui/kit';
import { exportReportPdf } from '@/web/lib/export-utils';

export function ReviewsTab({ t }) {
  const router = useRouter();
  const { team, teamReviews, activeManager, managerRecord } = t;
  const downloadPdf = () =>
    exportReportPdf({
      title: 'Team Performance Reviews',
      subtitle: `${managerRecord?.name ?? 'Manager'} · ${teamReviews.length} review(s)`,
      columns: [
        'Review ID',
        'Employee',
        'Cycle',
        'Date',
        'Rating',
        'Status',
        'Strengths',
        'Improvements',
        'Remarks',
      ],
      rows: teamReviews.map((r) => [
        r.id,
        r.employee,
        r.cycle,
        r.date,
        r.rating || '—',
        r.status,
        r.strengths || '—',
        r.improvements || '—',
        r.remarks || '—',
      ]),
    });

  return (
    <>
      <Card style={{ gap: 10 }}>
        <Heading>Reviews raised by this manager</Heading>
        <Buttons>
          <Button
            key="new"
            title="New review"
            disabled={!team.length}
            onPress={() => router.push({ pathname: '/team/review-form', params: { manager: activeManager } })}
          />
          <Button key="pdf" title="PDF" variant="outline" disabled={!teamReviews.length} onPress={downloadPdf} />
        </Buttons>
      </Card>

      {teamReviews.map((r) => (
        <ItemCard
          key={r.id}
          title={r.employee}
          badge={<Badge label={r.status} tone={r.status === 'Completed' ? 'primary' : 'warning'} />}
          lines={[
            r.empId,
            r.basis ?? 'Performance review',
            `${r.cycle}${r.period ? ` · ${r.period.from} → ${r.period.to}` : ''}`,
            r.date,
          ]}>
          <View style={{ gap: 6, marginTop: 4 }}>
            <Body style={{ fontWeight: '700' }}>
              {r.overallScore != null ? `${r.overallScore}/5 · ` : ''}
              {r.rating || '—'}
            </Body>
            {r.feedback ? (
              <Muted style={{ fontSize: 12 }}>
                {r.feedback.length > 140 ? `${r.feedback.slice(0, 140)}…` : r.feedback}
              </Muted>
            ) : null}
            {r.strengths ? <Muted style={{ fontSize: 12 }}>Strengths: {r.strengths}</Muted> : null}
            {r.improvements ? <Muted style={{ fontSize: 12 }}>Improve: {r.improvements}</Muted> : null}
            {!r.feedback && !r.strengths && !r.improvements ? <Muted style={{ fontSize: 12 }}>—</Muted> : null}
            <Wrap>
              {r.attachments?.length ? <Badge label={`${r.attachments.length} document(s)`} tone="muted" /> : null}
              {r.recommendation ? <Badge label={r.recommendation} tone="muted" /> : null}
              {r.employeeAck ? (
                <Badge label={`Acknowledged ${r.employeeAck.on}`} tone="primary" />
              ) : r.sharedWithEmployee && r.status === 'Completed' ? (
                <Badge label="Awaiting acknowledgement" tone="muted" />
              ) : null}
            </Wrap>
            <Buttons>
              <Button
                key="view"
                title="View"
                variant="outline"
                onPress={() =>
                  router.push({ pathname: '/team/review/[id]', params: { id: r.id, manager: activeManager } })
                }
              />
              {r.status !== 'Completed' ? (
                <Button
                  key="continue"
                  title="Continue"
                  onPress={() =>
                    router.push({ pathname: '/team/review-form', params: { manager: activeManager, reviewId: r.id } })
                  }
                />
              ) : null}
            </Buttons>
          </View>
        </ItemCard>
      ))}
      {teamReviews.length === 0 ? <Muted>No reviews yet for this team.</Muted> : null}
    </>
  );
}
