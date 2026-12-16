import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getMyBalances, listMyLeaveRequests, loadEmployeeLeaveTypes } from '@/api/leave';
import { ClubbingCard, CompOffCard, WithdrawLeaveSheet } from '@/features/self/LeaveParts';
import { errorMessage } from '@/lib/api';
import { TabHeader } from '@/ui/BackButton';
import { Button, Card, ErrorText, Loading, Muted } from '@/ui/components';
import { Progress } from '@/ui/dashboard';
import { fmtDate } from '@/ui/format';
import { Badge, Fab, ItemCard } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const LOP_TYPE = 'Loss of Pay (LOP)';
/** Same rule as the web My Leave screen: one card per leave type (LOP excluded); server balance line wins. */
function buildBalances(types, live, rows) {
  const same = (a, b) =>
    String(a ?? '')
      .trim()
      .toLowerCase() !== '' &&
    String(a ?? '')
      .trim()
      .toLowerCase() ===
      String(b ?? '')
        .trim()
        .toLowerCase();
  const isType = (v, t) => same(v, t.name) || same(v, t.code);
  const toNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return types
    .filter((t) => t.name !== LOP_TYPE && t.code !== 'LOP')
    .map((t) => {
      const line = live.find((b) => [b.type, b.leave_type, b.code, b.leave_type_code].some((v) => isType(v, t)));
      const mine = rows.filter((a) => isType(a.leaveType, t));
      const daysWith = (status) => mine.filter((a) => a.status === status).reduce((s, a) => s + toNum(a.days), 0);
      const used = line ? toNum(line.used) : daysWith('Approved');
      const pending = line ? toNum(line.pending) : daysWith('Pending');
      const entitled = line ? toNum(line.entitled ?? line.total) : toNum(t.leaveBalance ?? t.annual);
      const available = line && line.available != null ? toNum(line.available) : Math.max(0, entitled - used - pending);
      return { type: t.name, key: t.id, used, pending, entitled, available };
    });
}
function BalanceCard({ b }) {
  const c = useColors();
  const unlimited = b.available >= 999;
  const exhausted = !unlimited && b.available <= 0;
  return (
    <Card style={{ width: 160, gap: 4 }}>
      <Text style={{ color: c.muted, fontSize: 13 }} numberOfLines={1}>
        {b.type}
      </Text>
      <Text style={{ color: exhausted ? c.danger : c.text, fontSize: 26, fontWeight: '700' }}>
        {unlimited ? '∞' : b.available}
      </Text>
      <Muted style={{ fontSize: 12 }}>{unlimited ? 'no limit' : `of ${b.entitled} left`}</Muted>
      {!unlimited ? (
        <Progress
          value={b.entitled ? (b.used + b.pending) / b.entitled : 0}
          tone={exhausted ? 'danger' : 'primary'}
        />
      ) : null}
      <Muted style={{ fontSize: 11 }}>
        {b.used} used · {b.pending} on hold
      </Muted>
    </Card>
  );
}
/** My Leave (was a bottom tab; opened from the dashboard and the menu). It draws its own header with a back arrow. */
export default function LeaveScreen() {
  const c = useColors();
  const router = useRouter();
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const requests = useQuery({ queryKey: ['leave', 'my-requests'], queryFn: listMyLeaveRequests });
  const types = useQuery({ queryKey: ['leave', 'types'], queryFn: loadEmployeeLeaveTypes });
  // A failing balances call must not hide the screen (web uses Promise.allSettled).
  const balances = useQuery({ queryKey: ['leave', 'balances'], queryFn: () => getMyBalances().catch(() => []) });
  const refreshing = requests.isRefetching || types.isRefetching || balances.isRefetching;
  const qc = useQueryClient();
  const onRefresh = () => {
    qc.invalidateQueries({ queryKey: ['attendance', 'comp-off'] });
    qc.invalidateQueries({ queryKey: ['leave', 'clubbing'] });
    requests.refetch();
    types.refetch();
    balances.refetch();
  };
  const lines = buildBalances(types.data ?? [], balances.data ?? [], requests.data ?? []);
  const rows = requests.data ?? [];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 96 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <TabHeader title="My Leave" />
        <Muted>Apply for leave, attach documents and track approvals and remaining balance.</Muted>

        <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>Balance</Text>
        {types.isLoading ? (
          <Loading />
        ) : types.error ? (
          <ErrorText>{errorMessage(types.error, 'Could not load leave types.')}</ErrorText>
        ) : lines.length === 0 ? (
          <Muted>No leave types have been set up yet.</Muted>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            {lines.map((b) => (
              <BalanceCard key={b.key} b={b} />
            ))}
          </ScrollView>
        )}

        <ClubbingCard />

        <CompOffCard />

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>My leave requests</Text>
          <Muted>
            {rows.length} {rows.length === 1 ? 'request' : 'requests'}
          </Muted>
        </View>
        {requests.isLoading ? (
          <Loading />
        ) : requests.error ? (
          <ErrorText>{errorMessage(requests.error, 'Could not load your leave requests.')}</ErrorText>
        ) : rows.length === 0 ? (
          <Muted>You have no leave requests yet. Tap + to apply.</Muted>
        ) : (
          <View style={{ gap: 12 }}>
            {rows.map((r) => (
              <ItemCard
                key={String(r.apiId ?? r.id)}
                title={r.leaveType || 'Leave'}
                badge={<Badge label={r.status} />}
                lines={[
                  r.clubbing ? `Clubbed · ${r.clubbing.summary}` : null,
                  `${fmtDate(r.from)}${r.to && r.to !== r.from ? ` → ${fmtDate(r.to)}` : ''} · ${r.days} day${r.days === 1 ? '' : 's'}`,
                  r.dayPart && !/full/i.test(r.dayPart) ? r.dayPart : null,
                  r.id ? `Ref ${r.id}` : null,
                  r.description,
                  r.documents?.length ? `📎 ${r.documents.join(', ')}` : null,
                  r.decisionReason
                    ? `${r.status === 'Cancelled' ? 'Withdrawal remark' : 'Reason'}: ${r.decisionReason}`
                    : null,
                  r.status === 'Cancelled' ? 'Withdrawn by you' : null,
                ]}
                onPress={() => router.push(`/leave/${encodeURIComponent(String(r.apiId ?? r.id))}`)}>
                {/* Only a pending request can be withdrawn (same rule as the web). */}
                {r.status === 'Pending' ? (
                  <View style={{ marginTop: 6 }}>
                    <Button title="Withdraw" variant="outline" onPress={() => setWithdrawTarget(r)} />
                  </View>
                ) : null}
              </ItemCard>
            ))}
          </View>
        )}
      </ScrollView>
      <Fab onPress={() => router.push('/leave/apply')} />
      <WithdrawLeaveSheet request={withdrawTarget} onClose={() => setWithdrawTarget(null)} />
    </SafeAreaView>
  );
}
