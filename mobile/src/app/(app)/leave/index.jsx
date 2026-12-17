/**
 * My Leave (web /emp/leave). Server data only: GET /leave/balances/me, GET /leave-requests (every page),
 * GET /leave-requests/leave-types, GET /leave/flow, GET /attendance/holiday-calendars, and for approvers
 * GET /leave-approvals + /hr-leave-approvals (the "Team approvals" card). It draws its own header with a back arrow.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loadEmployeeHolidays } from '@/api/holidays';
import { getMyBalances, listLeaveApprovals, listMyLeaveRequests, loadEmployeeLeaveTypes } from '@/api/leave';
import { DashPanel, balanceLines } from '@/features/self/DashboardSections';
import { ClubbingCard, WithdrawLeaveSheet } from '@/features/self/LeaveParts';
import {
  ApprovalRoute,
  DateChip,
  EmptyNote,
  FilterChips,
  LEAVE_STATUS,
  Pill,
  StatTile,
  StatusPill,
  cancelledAfterApproval,
  TileGrid,
  buildBalances,
  dayDiff,
  daysText,
  fmtDay,
  fmtRange,
  holidayToneName,
  progressText,
  round,
  statusOf,
  todayIso,
  useLeaveFlow,
  whenText,
} from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { TabHeader } from '@/ui/BackButton';
import { Button, ErrorText, Loading, Muted } from '@/ui/components';
import { Fab } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';

function BalanceBox({ b }) {
  const c = useColors();
  const empty = !b.unpaid && b.available <= 0;
  return (
    <View style={[styles.box, { borderColor: c.border, backgroundColor: c.background }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
        <Text numberOfLines={2} style={{ flex: 1, color: c.text, fontSize: 13, fontWeight: '600' }}>
          {b.name}
        </Text>
        {b.code ? <Text style={{ color: c.muted, fontSize: 10.5, fontWeight: '700', marginTop: 2 }}>{b.code}</Text> : null}
      </View>
      {b.unpaid ? (
        <>
          <Text style={{ color: c.muted, fontSize: 18, fontWeight: '800' }}>Unpaid</Text>
          <Text style={{ color: c.muted, fontSize: 11.5 }}>No balance needed</Text>
        </>
      ) : (
        <>
          <Text style={{ color: empty ? c.danger : c.text, fontSize: 22, fontWeight: '800' }}>
            {round(b.available)}
            <Text style={{ color: c.muted, fontSize: 12, fontWeight: '500' }}>
              {b.entitled ? ` of ${round(b.entitled)} left` : ' left'}
            </Text>
          </Text>
          <View style={[styles.track, { backgroundColor: c.mutedBg }]}>
            <View
              style={[
                styles.fill,
                {
                  backgroundColor: empty ? c.danger : c.primary,
                  width: `${Math.round(Math.min(1, b.entitled ? b.available / b.entitled : 0) * 100)}%`,
                },
              ]}
            />
          </View>
          <Text numberOfLines={1} style={{ color: c.muted, fontSize: 11.5 }}>
            {round(b.used)} used · {round(b.pending)} on hold
          </Text>
        </>
      )}
    </View>
  );
}

function RequestRow({ r, onOpen, onWithdraw }) {
  const c = useColors();
  const s = statusOf(r.status);
  const [ink] = tone(c, s.tone);
  // Withdraw sits outside the tappable row (a button inside a button is not allowed on the web build).
  return (
    <View style={[styles.request, { borderColor: c.border, backgroundColor: c.background }]}>
    <Pressable
      onPress={() => onOpen(r)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.requestTap, { opacity: pressed ? 0.85 : 1 }]}>
      <DateChip iso={r.from} toneName={s.tone} />
      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: 14.5, fontWeight: '700' }}>
            {r.leaveType || 'Leave'}
          </Text>
          <StatusPill status={r.status} label={cancelledAfterApproval(r) ? 'Cancelled' : undefined} />
        </View>
        <Text style={{ color: c.text, fontSize: 12.5 }}>
          {fmtRange(r.from, r.to)}
          <Text style={{ color: c.muted }}>
            {' '}
            · {daysText(r.days)}
            {r.dayPart && !/full/i.test(r.dayPart) ? ` · ${r.dayPart}` : ''}
          </Text>
        </Text>
        <Text numberOfLines={1} style={{ color: ink, fontSize: 12, fontWeight: '600' }}>
          {progressText(r)}
        </Text>
        {r.clubbing ? (
          <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
            Clubbed · {r.clubbing.summary}
          </Text>
        ) : null}
        {r.decisionReason && r.status !== 'Pending' ? (
          <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
            “{r.decisionReason}”
          </Text>
        ) : null}
      </View>
    </Pressable>
      {r.canCancel ? (
        <View style={{ flexDirection: 'row', marginLeft: 56 }}>
          <Button
            title={r.status === 'Approved' ? 'Cancel leave' : 'Withdraw'}
            variant="outline"
            size="sm"
            icon="arrow-undo-outline"
            onPress={() => onWithdraw(r)}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Own approved / pending leave that has not ended, and holidays in the next 90 days. */
function ComingUp({ requests, holidays }) {
  const c = useColors();
  const today = todayIso();
  const items = [
    ...requests
      .filter((r) => (r.status === 'Approved' || r.status === 'Pending') && r.to >= today)
      .map((r) => ({
        key: `l-${r.apiId ?? r.id}`,
        date: r.from < today ? today : r.from,
        title: r.leaveType,
        sub: `${fmtRange(r.from, r.to)} · ${daysText(r.days)}`,
        toneName: statusOf(r.status).tone,
        tag: r.status === 'Approved' ? 'Leave' : 'Pending',
      })),
    ...holidays
      .filter((h) => dayDiff(h.date) >= 0 && dayDiff(h.date) <= 90)
      .map((h) => ({
        key: `h-${h.id}`,
        date: h.date,
        title: h.name,
        sub: `${fmtDay(h.date)} · ${h.type}`,
        toneName: holidayToneName(h.type),
        tag: whenText(dayDiff(h.date)),
      })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);
  if (!items.length) return <EmptyNote icon="calendar-outline" title="Nothing planned" text="Approved leave and holidays in the next three months show here." />;
  return (
    <View style={{ gap: 12 }}>
      {items.map((it) => (
        <View key={it.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <DateChip iso={it.date} toneName={it.toneName} size={42} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ color: c.text, fontSize: 13.5, fontWeight: '600' }}>
              {it.title}
            </Text>
            <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
              {it.sub}
            </Text>
          </View>
          <Pill toneName={it.toneName}>{it.tag}</Pill>
        </View>
      ))}
    </View>
  );
}

function ApprovalsCard({ waiting, onPress }) {
  const c = useColors();
  const [fg, bg] = tone(c, 'gold');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.banner, { backgroundColor: c.card, borderColor: c.border, opacity: pressed ? 0.85 : 1 }]}>
      <View style={[styles.bannerIcon, { backgroundColor: bg }]}>
        <Ionicons name="people-outline" size={20} color={fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 14.5 }}>Team approvals</Text>
        <Text style={{ color: c.muted, fontSize: 12.5 }}>
          {waiting ? `${waiting} request${waiting === 1 ? '' : 's'} waiting for you` : 'No request is waiting for you'}
        </Text>
      </View>
      {waiting ? (
        <View style={[styles.badge, { backgroundColor: c.danger }]}>
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{waiting}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={c.muted} />
    </Pressable>
  );
}

export default function LeaveScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { canScreen } = useAccess();
  const { steps, mySteps, configured } = useLeaveFlow();
  const [filter, setFilter] = useState('All');
  const [withdrawTarget, setWithdrawTarget] = useState(null);

  const requests = useQuery({ queryKey: ['leave', 'my-requests'], queryFn: listMyLeaveRequests });
  const types = useQuery({ queryKey: ['leave', 'types'], queryFn: loadEmployeeLeaveTypes });
  // A failing balances call must not hide the screen.
  const balances = useQuery({ queryKey: ['leave', 'balances'], queryFn: () => getMyBalances().catch(() => []) });
  const holidays = useQuery({ queryKey: ['holidays', 'employee'], queryFn: () => loadEmployeeHolidays(), retry: false });
  const canApprovals = canScreen('leave.leave.leave-requests', 'View');
  const approvals = useQuery({
    queryKey: ['leave', 'approvals'],
    queryFn: () => listLeaveApprovals(),
    enabled: canApprovals,
    retry: false,
  });

  const rows = useMemo(() => requests.data ?? [], [requests.data]);
  const lines = useMemo(
    () => buildBalances(types.data ?? [], balanceLines(balances.data ?? []), rows),
    [types.data, balances.data, rows],
  );
  const queue = approvals.data ?? [];
  const waiting = queue.filter((r) => r.status === 'Pending').length;
  const isApprover = canApprovals && (queue.length > 0 || (Array.isArray(mySteps) && mySteps.length > 0));

  const paid = lines.filter((b) => !b.unpaid);
  const left = paid.reduce((s, b) => s + (b.available || 0), 0);
  const total = paid.reduce((s, b) => s + (b.entitled || 0), 0);
  const used = paid.reduce((s, b) => s + (b.used || 0), 0);
  const count = (st) => rows.filter((r) => r.status === st).length;
  const onHold = rows.filter((r) => r.status === 'Pending').reduce((s, r) => s + (Number(r.days) || 0), 0);
  const shown = rows.filter((r) => filter === 'All' || r.status === filter);
  const loading = requests.isLoading || types.isLoading;
  const refreshing = requests.isRefetching || types.isRefetching || balances.isRefetching;

  const onRefresh = () => {
    qc.invalidateQueries({ queryKey: ['leave'] });
    qc.invalidateQueries({ queryKey: ['holidays', 'employee'] });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <TabHeader title="My Leave" />
        <Muted>Apply for leave, follow each approval step and keep an eye on your balance.</Muted>

        {isApprover ? <ApprovalsCard waiting={waiting} onPress={() => router.push('/leave/approvals')} /> : null}

        <TileGrid>
          <StatTile
            icon="calendar-outline"
            toneName="green"
            label="Available"
            value={loading ? null : round(left)}
            unit="days"
            ratio={total ? left / total : null}
            note="Paid leave left"
          />
          <StatTile icon="checkmark-circle-outline" toneName="orange" label="Used" value={loading ? null : round(used)} unit="days" note="Taken this year" />
          <StatTile
            icon="hourglass-outline"
            toneName="gold"
            label="Awaiting"
            value={loading ? null : count('Pending')}
            unit={count('Pending') === 1 ? 'request' : 'requests'}
            note={`${round(onHold)} days on hold`}
            onPress={() => setFilter('Pending')}
          />
          <StatTile icon="wallet-outline" toneName="slate" label="Entitlement" value={loading ? null : round(total)} unit="days" note="This year" />
        </TileGrid>

        <DashPanel title="Leave balance" subtitle="Days left by leave type">
          {types.isLoading ? (
            <Loading />
          ) : types.error ? (
            <ErrorText>{errorMessage(types.error, 'Could not load leave types.')}</ErrorText>
          ) : lines.length === 0 ? (
            <EmptyNote icon="wallet-outline" title="No leave types yet" text="Your company has not set up leave types for you." />
          ) : (
            <View style={styles.boxes}>
              {lines.map((b) => (
                <BalanceBox key={b.key} b={b} />
              ))}
            </View>
          )}
        </DashPanel>

        <DashPanel title="My requests" subtitle={`${rows.length} request${rows.length === 1 ? '' : 's'} · newest first`}>
          <FilterChips
            value={filter}
            onChange={setFilter}
            options={[
              { key: 'All', label: 'All', count: rows.length },
              ...Object.entries(LEAVE_STATUS).map(([key, v]) => ({ key, label: v.label, count: count(key) })),
            ]}
          />
          {requests.isLoading ? (
            <Loading />
          ) : requests.error ? (
            <ErrorText>{errorMessage(requests.error, 'Could not load your leave requests.')}</ErrorText>
          ) : shown.length === 0 ? (
            <EmptyNote
              icon="file-tray-outline"
              title={rows.length ? 'No matching requests' : 'No leave requests yet'}
              text={rows.length ? 'Try another status.' : 'Tap + to send your first request.'}
            />
          ) : (
            <View style={{ gap: 10 }}>
              {shown.map((r) => (
                <RequestRow
                  key={String(r.apiId ?? r.id)}
                  r={r}
                  onOpen={(x) => router.push(`/leave/${encodeURIComponent(String(x.apiId ?? x.id))}`)}
                  onWithdraw={setWithdrawTarget}
                />
              ))}
            </View>
          )}
        </DashPanel>

        <DashPanel title="Approval route" subtitle={configured ? 'As set by your company' : 'Standard route'}>
          <ApprovalRoute steps={steps} />
          <Text style={{ color: c.muted, fontSize: 12 }}>You can withdraw a request while it is pending, and cancel approved leave until its first day.</Text>
        </DashPanel>

        <DashPanel title="Coming up" subtitle="Your leave and holidays" action="Holidays" onAction={() => router.push('/holidays')}>
          <ComingUp requests={rows} holidays={holidays.data ?? []} />
        </DashPanel>

        <ClubbingCard />
      </ScrollView>
      <Fab onPress={() => router.push('/leave/apply')} label="Apply for leave" />
      <WithdrawLeaveSheet request={withdrawTarget} onClose={() => setWithdrawTarget(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  box: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 14, padding: 12, gap: 5 },
  track: { height: 5, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
  request: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  requestTap: { flexDirection: 'row', gap: 12 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, padding: 14 },
  bannerIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
});
