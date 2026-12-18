/**
 * Resignation Approvals (web /emp/resignation-approvals, ResignationApprovalsView), for the roles the company's
 * Career & Exit approval flow gives a step. The server says which tabs the person holds
 * (GET /career-exit/resignation-approvals/summary): Pending (approve / reject at their step), History (what they
 * decided), All requests (with CSV export) and Full & Final (the settlements of the final approval's roles).
 */
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { exportApprovalRequests, getApprovalSummary, listApprovalTab, listFnf } from '@/api/careerExit';
import { DecisionSheet } from '@/features/exit/DecisionSheet';
import {
  AssetProgress,
  FNF_TONE,
  MyDecision,
  Notice,
  PersonRow,
  StatusPill,
  StepTrack,
  dayText,
  inr,
  useDebounced,
} from '@/features/exit/exitKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { EmptyNote, FilterChips, Pill, StatTile, TileGrid } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field, Loading } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const PAGE_SIZE = 20;
const STATUSES = ['Pending', 'Approved', 'Rejected', 'Withdrawn'];

const TABS = [
  {
    key: 'pending',
    label: 'Pending',
    count: 'pending',
    title: 'Waiting for you',
    subtitle: 'Resignations at your approval step, oldest first',
    empty: 'Nothing is waiting for your approval.',
  },
  {
    key: 'history',
    label: 'History',
    title: 'Your decisions',
    subtitle: 'Resignations you approved or rejected',
    empty: 'You have not approved or rejected a resignation yet.',
  },
  {
    key: 'all',
    label: 'All requests',
    count: 'all',
    title: 'All requests',
    subtitle: 'Every resignation you may see, newest first',
    empty: 'No resignation requests yet.',
  },
  { key: 'fnf', label: 'Full & Final', count: 'fnf' },
];

const STATS = [
  { tab: 'pending', count: 'pending', label: 'Waiting for you', note: 'Need your decision', icon: 'hourglass-outline', toneName: 'gold' },
  { tab: 'history', count: 'approved_by_me', label: 'Approved by you', note: 'At your step', icon: 'thumbs-up-outline', toneName: 'green' },
  { tab: 'history', count: 'rejected_by_me', label: 'Rejected by you', note: 'At your step', icon: 'thumbs-down-outline', toneName: 'red' },
  { tab: 'all', count: 'all', label: 'All requests', note: 'In the register', icon: 'list-outline', toneName: 'slate' },
  { tab: 'fnf', count: 'fnf', label: 'Full & Final', note: 'To settle', icon: 'cube-outline', toneName: 'blue' },
];

const nextPage = (last) => (last.page * last.page_size < last.total ? last.page + 1 : undefined);

export default function ResignationApprovalsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const summary = useQuery({ queryKey: ['career-exit', 'summary'], queryFn: getApprovalSummary, retry: false });
  const [tab, setTab] = useState('pending');
  const [decision, setDecision] = useState(null);
  const s = summary.data;
  const visible = s ? TABS.filter((t) => s.tabs?.[t.key]?.view) : [];
  const active = visible.find((t) => t.key === tab) ?? visible[0];
  const stats = s ? STATS.filter((st) => s.tabs?.[st.tab]?.view) : [];
  const reload = () => qc.invalidateQueries({ queryKey: ['career-exit'] });

  return (
    <>
      <Header title="Resignation approvals" />
      <Page onRefresh={reload} refreshing={summary.isRefetching}>
        <Intro />
        {summary.isLoading ? (
          <Loading />
        ) : summary.error ? (
          <DashPanel>
            <ErrorText>{errorMessage(summary.error, 'Could not load the resignation approvals.')}</ErrorText>
          </DashPanel>
        ) : s ? (
          <>
            {!s.configured ? (
              <Notice toneName="gold" icon="warning-outline">
                No approval flow is saved yet, so nobody can approve. Ask your administrator to set it in Master Data →
                Career & Exit Approval Flow.
              </Notice>
            ) : null}

            {stats.length ? (
              <TileGrid>
                {stats.map((st) => (
                  <StatTile
                    key={st.count}
                    icon={st.icon}
                    toneName={st.toneName}
                    label={st.label}
                    value={s.counts?.[st.count] ?? 0}
                    note={st.note}
                    active={active?.key === st.tab}
                    onPress={() => setTab(st.tab)}
                  />
                ))}
              </TileGrid>
            ) : null}

            <FlowPanel summary={s} />

            {visible.length > 1 ? (
              <FilterChips
                value={active?.key}
                onChange={setTab}
                options={visible.map((t) => ({ key: t.key, label: t.label, count: t.count ? (s.counts?.[t.count] ?? 0) : null }))}
              />
            ) : null}

            {!active ? null : active.key === 'fnf' ? (
              <FnfList onOpen={(id) => router.push(`/resignation-approvals/fnf/${id}`)} />
            ) : (
              <RequestsList
                key={active.key}
                tab={active}
                summary={s}
                onOpen={(id) => router.push(`/resignation-approvals/${id}`)}
                onDecide={setDecision}
              />
            )}
          </>
        ) : null}
      </Page>
      <DecisionSheet
        decision={decision}
        onClose={() => setDecision(null)}
        onDone={() => {
          setDecision(null);
          reload();
          qc.invalidateQueries({ queryKey: ['resignation'] });
        }}
      />
    </>
  );
}

function Intro() {
  const c = useColors();
  return (
    <Text style={{ color: c.muted, fontSize: 13.5, lineHeight: 19 }}>
      Review resignations at your approval step. The employee goes on notice after the final approval.
    </Text>
  );
}

/** The three steps of the company's flow with who does each; the person's own steps are marked (web FlowStrip). */
function FlowPanel({ summary }) {
  const c = useColors();
  return (
    <DashPanel title="Approval flow" subtitle="One approval finishes a step">
      <View style={{ gap: 8 }}>
        {(summary.steps ?? []).map((step) => {
          const mine = (summary.my_steps ?? []).includes(step.key);
          return (
            <View
              key={step.key}
              style={[
                styles.flowRow,
                { borderColor: mine ? c.primary : c.border, backgroundColor: mine ? c.primarySoft : c.background },
              ]}>
              <View style={[styles.flowNo, { backgroundColor: mine ? c.primary : c.mutedBg }]}>
                <Text style={{ color: mine ? c.primaryText : c.muted, fontSize: 12, fontWeight: '800' }}>{step.order}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '700' }}>{step.label}</Text>
                <Text numberOfLines={2} style={{ color: c.muted, fontSize: 12 }}>
                  {(step.roles ?? []).join(', ') || 'No role assigned'}
                </Text>
              </View>
              {mine ? <Pill toneName="green">Your step</Pill> : null}
            </View>
          );
        })}
      </View>
    </DashPanel>
  );
}

/** Search, filters and the cards of one tab, 20 at a time (web RequestsTab). */
function RequestsList({ tab, summary, onOpen, onDecide }) {
  const c = useColors();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [step, setStep] = useState('');
  const [exporting, setExporting] = useState(false);
  const term = useDebounced(search.trim());
  const q = useInfiniteQuery({
    queryKey: ['career-exit', 'desk', tab.key, status, step, term],
    queryFn: ({ pageParam }) =>
      listApprovalTab({
        tab: tab.key,
        status: status || undefined,
        step: step || undefined,
        search: term || undefined,
        page: pageParam,
        page_size: PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const rows = q.data?.pages.flatMap((p) => p.items ?? []) ?? [];
  const total = q.data?.pages[0]?.total ?? 0;
  const mySteps = (summary.steps ?? []).filter((st) => (summary.my_steps ?? []).includes(st.key));
  const canExport = tab.key === 'all' && summary.tabs?.all?.export;
  const filtered = Boolean(term || status || step);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await exportApprovalRequests({ status: status || undefined, search: term || undefined });
    } catch (e) {
      Alert.alert('Export', errorMessage(e, 'Could not export.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <DashPanel title={tab.title} subtitle={tab.subtitle}>
      <Field value={search} onChangeText={setSearch} maxLength={100} placeholder="Search employee, reason or request no." />
      {tab.key === 'pending' && mySteps.length > 1 ? (
        <FilterChips
          value={step}
          onChange={setStep}
          options={[{ key: '', label: 'All my steps' }, ...mySteps.map((st) => ({ key: st.key, label: st.label }))]}
        />
      ) : null}
      {tab.key !== 'pending' ? (
        <FilterChips
          value={status}
          onChange={setStatus}
          options={[{ key: '', label: 'All statuses' }, ...STATUSES.map((name) => ({ key: name, label: name }))]}
        />
      ) : null}
      {canExport ? (
        <Button
          title="Export CSV"
          variant="outline"
          size="sm"
          icon="download-outline"
          loading={exporting}
          disabled={!total}
          onPress={exportCsv}
        />
      ) : null}

      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorText>{errorMessage(q.error, 'Could not load the resignation requests.')}</ErrorText>
      ) : !rows.length ? (
        <EmptyNote
          icon={tab.key === 'pending' && !filtered ? 'checkmark-done-outline' : 'file-tray-outline'}
          title={filtered ? 'No requests match' : tab.key === 'pending' ? 'All caught up' : 'Nothing here'}
          text={filtered ? 'Try another search or filter.' : tab.empty}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {rows.map((row) => (
            <RequestCard
              key={row.id}
              row={row}
              history={tab.key === 'history'}
              onOpen={() => onOpen(row.id)}
              onApprove={row.actions?.can_approve ? () => onDecide({ row, action: 'approve' }) : null}
              onReject={row.actions?.can_reject ? () => onDecide({ row, action: 'reject' }) : null}
            />
          ))}
          <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>
            Showing {rows.length} of {total}
          </Text>
          {q.hasNextPage ? (
            <Button
              title="Load more"
              variant="outline"
              size="sm"
              loading={q.isFetchingNextPage}
              onPress={() => q.fetchNextPage()}
            />
          ) : null}
        </View>
      )}
    </DashPanel>
  );
}

/** One resignation: who, why, the last day, the three steps and where it stands; tap for the details. */
function RequestCard({ row, history, onOpen, onApprove, onReject }) {
  const c = useColors();
  const lastDay = row.final_last_working_day || row.requested_last_working_day;
  // Only the summary opens the details: the decision buttons sit outside it, so a button is never
  // inside another (web) and screen readers still reach each one (iOS groups a pressable's children).
  return (
    <View style={[styles.card, { borderColor: c.border, backgroundColor: c.background }]}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`View ${row.request_no}`}
        style={({ pressed }) => [{ gap: 10 }, pressed && { opacity: 0.85 }]}>
        <PersonRow
          name={row.employee?.name}
          sub={[row.employee?.code, row.employee?.department].filter(Boolean).join(' · ')}
          right={<Text style={{ color: c.muted, fontSize: 11, fontWeight: '600' }}>{row.request_no}</Text>}
        />
        <View style={[styles.band, { backgroundColor: c.mutedBg }]}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>{row.reason}</Text>
          <Text style={{ color: c.text, fontSize: 13 }}>
            Last day {dayText(lastDay) || '—'}
            {row.final_last_working_day ? '' : ' (requested)'}
          </Text>
          <Text style={{ color: c.muted, fontSize: 12 }}>Applied {dayText(row.submitted_at)}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <StepTrack steps={row.steps} />
          <StatusPill status={row.status} label={row.status_label} />
        </View>
        {row.status_message && row.status_message !== row.status_label ? (
          <Text style={{ color: c.muted, fontSize: 12.5 }}>{row.status_message}</Text>
        ) : null}
        {history && row.my_decision ? <MyDecision row={row} /> : null}
      </Pressable>
      {onApprove || onReject ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {onReject ? (
            <View style={{ flex: 1 }}>
              <Button title="Reject" variant="outline" icon="close" onPress={onReject} />
            </View>
          ) : null}
          {onApprove ? (
            <View style={{ flex: 1 }}>
              <Button title="Approve" icon="checkmark" onPress={onApprove} />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Full & Final settlements the person may read; tap for the form (web FnfSettlements). */
function FnfList({ onOpen }) {
  const c = useColors();
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const q = useInfiniteQuery({
    queryKey: ['career-exit', 'fnf', filter, term],
    queryFn: ({ pageParam }) =>
      listFnf({
        status: filter === 'All' ? undefined : filter,
        search: term || undefined,
        page: pageParam,
        page_size: PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const rows = q.data?.pages.flatMap((p) => p.items ?? []) ?? [];
  const counts = q.data?.pages[0]?.counts ?? {};
  const total = q.data?.pages[0]?.total ?? 0;
  const all = Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0);
  const filtered = Boolean(term || filter !== 'All');
  return (
    <DashPanel
      title="Full & Final settlements"
      subtitle="Each resignation that gets its final approval comes here, with the assets the employee still holds">
      <FilterChips
        value={filter}
        onChange={setFilter}
        options={[
          { key: 'All', label: 'All', count: q.data ? all : null },
          { key: 'Draft', label: 'Draft', count: q.data ? (counts.Draft ?? 0) : null },
          { key: 'Settled', label: 'Settled', count: q.data ? (counts.Settled ?? 0) : null },
        ]}
      />
      <Field value={search} onChangeText={setSearch} maxLength={100} placeholder="Search employee or request no." />
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorText>{errorMessage(q.error, 'Could not load the settlements.')}</ErrorText>
      ) : !rows.length ? (
        <EmptyNote
          icon="cube-outline"
          title={filtered ? 'No settlements match' : 'Nothing here'}
          text={filtered ? 'Try another search or filter.' : 'No Full & Final settlements yet.'}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {rows.map((row) => (
            <FnfCard key={row.id} row={row} onOpen={() => onOpen(row.id)} />
          ))}
          <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>
            Showing {rows.length} of {total}
          </Text>
          {q.hasNextPage ? (
            <Button title="Load more" variant="outline" size="sm" loading={q.isFetchingNextPage} onPress={() => q.fetchNextPage()} />
          ) : null}
        </View>
      )}
    </DashPanel>
  );
}

function FnfCard({ row, onOpen }) {
  const c = useColors();
  const net = Number(row.net_payable ?? 0);
  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`Open the F&F form of ${row.no}`}
      style={({ pressed }) => [styles.card, { borderColor: c.border, backgroundColor: c.background, opacity: pressed ? 0.9 : 1 }]}>
      <PersonRow
        name={row.employee?.name}
        sub={[row.employee?.code, row.employee?.department].filter(Boolean).join(' · ')}
        right={<StatusPill status={row.status} tones={FNF_TONE} />}
      />
      <View style={[styles.band, { backgroundColor: c.mutedBg, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>
            {row.no} <Text style={{ color: c.muted, fontWeight: '500' }}>· {row.request_no}</Text>
          </Text>
          <Text style={{ color: c.text, fontSize: 12.5 }}>Last working day {dayText(row.last_working_day) || '—'}</Text>
          <AssetProgress total={row.assets?.total ?? 0} pending={row.assets?.pending ?? 0} />
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: c.text, fontSize: 15, fontWeight: '800' }}>{inr(Math.abs(net))}</Text>
          <Text style={{ color: c.muted, fontSize: 11 }}>{net >= 0 ? 'payable' : 'recoverable'}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
        <Text style={{ color: c.primary, fontSize: 12.5, fontWeight: '700' }}>Open F&F form</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  band: { borderRadius: 12, padding: 10, gap: 3 },
  flowRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 10 },
  flowNo: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
