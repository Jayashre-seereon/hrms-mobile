import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Alert, Text, View } from 'react-native';
import { deleteDraft, getMyTimesheetSummary, getMyTimesheetYtd, submitDraft } from '@/api/timesheets';
import { CONTRACTED_HOURS } from '@/features/self/TimesheetRow';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Loading, Muted } from '@/ui/components';
import { fmtDate, fmtTime } from '@/ui/format';
import { Badge, Fab, Header, ItemCard, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { ExportBar } from '@/ui/ExportBar';
import { displayName, profileOf, useSession } from '@/store/session';
const TONE = {
  Approved: 'success',
  Rejected: 'danger',
  Submitted: 'warning',
  Draft: 'muted',
};
function Kpi({ label, value }) {
  const c = useColors();
  return (
    <View style={{ width: '33%', alignItems: 'center', gap: 2, paddingVertical: 6 }}>
      <Text style={{ fontSize: 20, fontWeight: '700', color: c.text }}>{value ?? 0}</Text>
      <Muted style={{ fontSize: 12, textAlign: 'center' }}>{label}</Muted>
    </View>
  );
}
/** "N task(s) · X hrs · Overtime +1.50 h" of one day, as in the web history. */
function dayLine(g) {
  const entries = g.entries ?? [];
  const hours = Number(
    g.day_hours ??
      entries.filter((e) => e.status !== 'Rejected').reduce((s, e) => s + (Number(e.hours) || 0), 0),
  );
  const verdict = g.verdict;
  const delta =
    verdict === 'Overtime'
      ? ` +${Number(g.overtime_delta ?? hours - CONTRACTED_HOURS).toFixed(2)} h`
      : verdict === 'Short hours'
        ? ` -${Number(g.short_hours_delta ?? CONTRACTED_HOURS - hours).toFixed(2)} h`
        : '';
  return `${entries.length} task(s) · ${hours.toFixed(2)} hrs${verdict ? ` · ${verdict}${delta}` : ''}`;
}
const fixed = (v) => Number(v ?? 0).toFixed(2);
/** Financial-year summary (GET /timesheets/me/ytd). */
function YtdCard() {
  const c = useColors();
  const q = useQuery({ queryKey: ['timesheets', 'ytd'], queryFn: () => getMyTimesheetYtd() });
  if (q.isLoading || q.error || !q.data) return null;
  const y = q.data;
  const projects = (y.by_project ?? []).filter((p) => Number(p.hours) > 0).slice(0, 5);
  return (
    <Card style={{ gap: 6 }}>
      <Text style={{ color: c.text, fontWeight: '700' }}>Year to date{y.fy_label ? ` · ${y.fy_label}` : ''}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Kpi label="Total hours" value={y.total_hours} />
        <Kpi label="Billable" value={y.billable_hours} />
        <Kpi label="Avg / day" value={y.avg_per_day} />
        <Kpi label="Approved" value={`${y.approved_pct ?? 0}%`} />
      </View>
      {projects.length ? (
        <Muted style={{ fontSize: 12 }}>{projects.map((p) => `${p.project}: ${p.hours} h`).join(' · ')}</Muted>
      ) : null}
    </Card>
  );
}
/** The web "My Timesheet History" export. */
function historyExport(groups, kpis, me) {
  const code = profileOf(me).employee_code ?? 'my';
  const rows = groups
    .flatMap((g) =>
      (g.entries ?? []).map((e) => [
        e.date ?? g.date,
        Number(g.day_hours || e.hours || 0).toFixed(2),
        g.verdict || '—',
        e.task,
        e.start_time && e.end_time ? `${e.start_time} - ${e.end_time}` : '-',
        String(e.hours ?? 0),
        e.task_status || 'In Progress',
        e.status,
      ]),
    )
    .sort((a, b) => String(b[0]).localeCompare(String(a[0])));
  return {
    name: `${code}-timesheets`,
    title: 'My Timesheet History',
    subtitle: `${displayName(me)} · ${code}`,
    summary: [
      { label: 'Entries', value: String(kpis.entries_logged ?? rows.length) },
      { label: 'Total hours', value: String(kpis.total_hours ?? 0) },
      { label: 'Overtime', value: `${kpis.overtime_hours ?? 0} h` },
      { label: 'Short hours', value: `${kpis.short_hours ?? 0} h` },
    ],
    columns: ['Date', 'Day hours', 'Verdict', 'Task', 'Time', 'Hours', 'Task status', 'Approval'],
    rows,
  };
}
/** My timesheets (web: MyTimesheetsView → GET /timesheets/me: kpis + grouped_history). */
export default function TimesheetsScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useSession((s) => s.me);
  const query = useQuery({ queryKey: ['timesheets', 'me'], queryFn: () => getMyTimesheetSummary() });
  const refresh = () => qc.invalidateQueries({ queryKey: ['timesheets'] });
  const submit = useMutation({
    mutationFn: (id) => submitDraft(id),
    onSuccess: () => {
      refresh();
      Alert.alert('Timesheets', 'Timesheet submitted for approval');
    },
    onError: (err) => Alert.alert('Timesheets', errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (id) => deleteDraft(id),
    onSuccess: refresh,
    onError: (err) => Alert.alert('Timesheets', errorMessage(err)),
  });
  const kpis = query.data?.kpis ?? {};
  const groups = query.data?.grouped_history ?? [];
  return (
    <View style={{ flex: 1 }}>
      <Header title="Timesheets" />
      <Page onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <ErrorText>{errorMessage(query.error, 'Could not load your timesheets.')}</ErrorText>
        ) : (
          <>
            <Muted>
              Log as many tasks as you need per day. Weekly formats let you pick the days first, then fill each one.
            </Muted>
            <Card style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 0 }}>
              <Kpi label="Entries logged" value={kpis.entries_logged} />
              <Kpi label="Total hours" value={fixed(kpis.total_hours)} />
              <Kpi label="Overtime" value={`${fixed(kpis.overtime_hours)} h`} />
              <Kpi label="Short hours" value={`${fixed(kpis.short_hours)} h`} />
              <Kpi label="Awaiting approval" value={kpis.awaiting_approval} />
            </Card>
            <YtdCard />
            <Text style={{ color: c.text, fontWeight: '700' }}>Timesheet history</Text>
            <Muted style={{ fontSize: 12 }}>
              Contracted {CONTRACTED_HOURS} h/day · overtime and short hours are flagged per day
            </Muted>
            <ExportBar disabled={!groups.length} getData={() => historyExport(groups, kpis, me)} />
            {groups.length === 0 ? <Muted>No timesheet entries yet — tap + (Fill Timesheet) to log your day.</Muted> : null}
            {groups.map((g) => (
              <View key={g.date} style={{ gap: 8 }}>
                <View style={{ gap: 2 }}>
                  <Text style={{ color: c.text, fontWeight: '700' }}>{fmtDate(g.date)}</Text>
                  <Muted style={{ fontSize: 12 }}>{dayLine(g)}</Muted>
                </View>
                {(g.entries ?? []).map((e) => (
                  <ItemCard
                    key={String(e.id)}
                    title={e.task || 'Task'}
                    badge={<Badge label={e.status} tone={TONE[e.status]} />}
                    lines={[
                      [
                        e.project,
                        `${e.hours ?? 0} h`,
                        e.start_time && e.end_time ? `${fmtTime(e.start_time)}–${fmtTime(e.end_time)}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · '),
                      e.task_status ? `Task: ${e.task_status}` : null,
                      e.description,
                      e.remarks ? `Remarks: ${e.remarks}` : null,
                    ]}>
                    {e.status === 'Draft' || e.status === 'Rejected' ? (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                        <View style={{ flex: 1 }}>
                          <Button
                            title={e.status === 'Rejected' ? 'Correct & resubmit' : 'Edit'}
                            variant="outline"
                            onPress={() =>
                              router.push({
                                pathname: '/timesheets/new',
                                params: { entry: JSON.stringify({ ...e, date: e.date ?? g.date }) },
                              })
                            }
                          />
                        </View>
                        {e.status === 'Draft' ? (
                          <>
                            <View style={{ flex: 1 }}>
                              <Button
                                title="Submit"
                                loading={submit.isPending && submit.variables === e.id}
                                onPress={() => submit.mutate(e.id)}
                              />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Button
                                title="Delete"
                                variant="danger"
                                loading={remove.isPending && remove.variables === e.id}
                                onPress={() =>
                                  Alert.alert('Delete draft', 'Delete this draft entry?', [
                                    { text: 'Cancel', style: 'cancel' },
                                    { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(e.id) },
                                  ])
                                }
                              />
                            </View>
                          </>
                        ) : null}
                      </View>
                    ) : null}
                  </ItemCard>
                ))}
              </View>
            ))}
          </>
        )}
      </Page>
      <Fab onPress={() => router.push('/timesheets/new')} />
    </View>
  );
}
