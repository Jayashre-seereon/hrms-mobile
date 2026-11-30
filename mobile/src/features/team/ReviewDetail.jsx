/** A review as the manager sees it (web TeamReviewDetail, mode "manager"). */
import { View } from 'react-native';
import { KV, Strong, Wrap } from '@/features/projects/parts';
import { Button, Card, Muted } from '@/ui/components';
import { Badge, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { exportReportPdf } from '@/web/lib/export-utils';
import { Stars } from './Stars';

function reviewPdf(r) {
  exportReportPdf({
    title: `${r.cycle} — ${r.employee}`,
    subtitle: `${r.basis ?? 'Performance review'} · by ${r.manager} · ${r.date} · overall ${r.overallScore ?? '—'}/5 (${r.rating || 'unrated'})`,
    columns: ['Item', 'Detail', 'Rating'],
    rows: [
      ...(r.goals ?? []).map((g) => [`Goal: ${g.title}`, `Target ${g.target} · Achieved ${g.achieved}`, g.rating ?? '—']),
      ...(r.params ?? []).map((p) => [`Parameter: ${p.name} (${p.weight} %)`, p.note || '—', p.rating ?? '—']),
      ['Feedback', r.feedback ?? '', ''],
      ['Suggestions', r.suggestions ?? '', ''],
      ['Development plan', r.developmentPlan ?? '', ''],
      ['Recommendation', r.recommendation ?? '', ''],
    ],
  });
}

export function ReviewDetail({ r }) {
  const c = useColors();
  return (
    <Page>
      <Header title={r.id} />
      <Card style={{ gap: 4 }}>
        <Strong style={{ fontSize: 17, fontWeight: '800' }}>
          {r.cycle} · {r.employee}
        </Strong>
        <Muted style={{ fontSize: 12 }}>
          {r.basis ?? 'Performance review'} · {r.period ? `${r.period.from} → ${r.period.to} · ` : ''}by {r.manager} on{' '}
          {r.date}
        </Muted>
      </Card>
      <Card style={{ gap: 6, backgroundColor: c.primarySoft }}>
        <Strong>Overall</Strong>
        <Strong style={{ fontSize: 24, fontWeight: '800' }}>{r.overallScore ?? '—'}</Strong>
        <Muted>/ 5 · {r.rating || '—'}</Muted>
        <Wrap>
          {r.recommendation ? <Badge label={r.recommendation} tone="muted" /> : null}
          <Badge label={r.status} tone="muted" />
        </Wrap>
      </Card>
      {r.goals?.length ? (
        <Card style={{ gap: 12 }}>
          {r.goals.map((g) => (
            <View key={g.goalId} style={{ gap: 3 }}>
              <Strong>{g.title}</Strong>
              <Muted style={{ fontSize: 12 }}>Target: {g.target}</Muted>
              <Muted style={{ fontSize: 12 }}>Achieved: {g.achieved}</Muted>
              <Wrap>
                <Badge label={`${g.weight} %`} tone="muted" />
                <Stars value={g.rating} size={16} />
              </Wrap>
            </View>
          ))}
        </Card>
      ) : null}
      {r.params?.length ? (
        <Card style={{ gap: 10 }}>
          {r.params.map((p) => (
            <View key={p.paramId} style={{ gap: 3 }}>
              <Wrap>
                <Strong>{p.name}</Strong>
                <Badge label={`${p.weight} %`} tone="muted" />
                <Stars value={p.rating} size={16} />
              </Wrap>
              {p.note ? <Muted style={{ fontSize: 12 }}>{p.note}</Muted> : null}
            </View>
          ))}
        </Card>
      ) : null}
      <Card>
        <KV
          items={[
            ['Feedback', r.feedback ?? '—'],
            ['Strengths', r.strengths],
            ['Areas to improve', r.improvements],
            ['Suggestions', r.suggestions ?? ''],
            ['Development plan', r.developmentPlan ?? ''],
            ['Documents', (r.attachments ?? []).join(', ')],
            ['Private remarks', r.remarks],
            ['Shared with employee', r.sharedWithEmployee ? 'Yes' : 'No'],
            [
              'Employee acknowledgement',
              r.employeeAck ? `${r.employeeAck.on} — "${r.employeeAck.comment}"` : 'Pending',
            ],
          ]}
        />
      </Card>
      <Button title="Review PDF" variant="outline" onPress={() => reviewPdf(r)} />
    </Page>
  );
}
