/**
 * Employee dashboard, drawn like the web MyDashboardView on a phone: plain greeting header, today's punch card,
 * KPI cards, this month, quick actions, leave balance (+ holidays in the free space beside one leave card),
 * upcoming holidays, promotion and notices. Neutral surfaces; colour only for the primary button and for
 * attendance status (present green, absent red, leave gold — fixed, not the company colour).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getMySummary, getTodayStatus } from '@/api/attendance';
import { loadEmployeeHolidays } from '@/api/holidays';
import { getMyBalances } from '@/api/leave';
import Panel from '@/features/dashboard/Panel';
import {
  AppraisalOutcomeCard,
  balanceLines,
  DashboardKpis,
  DashPanel,
  NoticesCard,
  round,
  useDashboardExtras,
} from '@/features/self/DashboardSections';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { displayName, profileOf, useSession } from '@/store/session';
import { Button, ErrorText, Muted } from '@/ui/components';
import { Progress, Skeleton } from '@/ui/dashboard';
import { fmtTime } from '@/ui/format';
import { HelpAlerts } from '@/ui/HelpAlerts';
import { MyAvatar } from '@/ui/MyAvatar';
import { isNoEmployeeProfile } from '@/ui/NoEmployeeProfile';
import { MenuButton } from '@/ui/SideMenu';
import { useColors } from '@/ui/theme';

const num = (v) => (v == null || Number.isNaN(Number(v)) ? null : Number(v));
const hours = (v) => (num(v) == null ? '—' : `${Number(v).toFixed(1)}h`);
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};
const localIso = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** "2026-12" → "December 2026". */
const monthName = (period) => {
  const m = /^(\d{4})-(\d{2})/.exec(String(period ?? ''));
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date();
  return d.toLocaleDateString([], { month: 'long', year: 'numeric' });
};
/** Days from today to a YYYY-MM-DD date: "Today", "Tomorrow", "In 10 days". */
function daysAway(isoDate) {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const now = new Date();
  const diff = Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
  return diff <= 0 ? 'Today' : diff === 1 ? 'Tomorrow' : `In ${diff} days`;
}

// Fixed attendance colours, the same as the attendance calendar (AttendanceHistoryBody STATUS_TONE).
const PRESENT = { light: ['#047857', '#E3F5EC'], dark: ['#34D399', '#0F2E24'] };
const ABSENT = { light: ['#DC2626', '#FDECEC'], dark: ['#F87171', '#3A1414'] };

// Leave boxes are LEAVE_BOX wide with GAP between them. When they leave at least HOLIDAYS_MIN of the leave card's
// inner width free, the next holidays fill that space instead of a separate "Upcoming holidays" card.
const LEAVE_BOX = 140;
const GAP = 10;
const HOLIDAYS_MIN = 150;
// Screen padding (16 + 16) + card padding (16 + 16) + card border (1 + 1).
const PANEL_INSET = 66;

function Clock() {
  const c = useColors();
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  return (
    <Text style={{ color: c.text, fontSize: 34, fontWeight: '700', letterSpacing: 0.3 }}>
      {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
    </Text>
  );
}

function InfoChip({ icon, label, value }) {
  const c = useColors();
  return (
    <View style={[styles.chip, { borderColor: c.border, backgroundColor: c.card }]}>
      <Ionicons name={icon} size={13} color={c.muted} />
      <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
        {label}
      </Text>
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 12, fontWeight: '600', flexShrink: 1 }}>
        {value}
      </Text>
    </View>
  );
}

function TimeBox({ icon, label, value }) {
  const c = useColors();
  return (
    <View style={[styles.timeBox, { borderColor: c.border }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Ionicons name={icon} size={13} color={c.muted} />
        <Text style={{ color: c.muted, fontSize: 12 }}>{label}</Text>
      </View>
      <Text style={{ color: c.text, fontSize: 16, fontWeight: '700', marginTop: 2 }}>{value}</Text>
    </View>
  );
}

function MonthStat({ icon, color, label, value }) {
  const c = useColors();
  return (
    <View style={[styles.monthStat, { backgroundColor: c.mutedBg }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Ionicons name={icon} size={13} color={color ?? c.muted} />
        <Text style={{ color: c.muted, fontSize: 12 }}>{label}</Text>
      </View>
      <Text style={{ color: c.text, fontSize: 22, fontWeight: '700', marginTop: 2 }}>{value ?? '—'}</Text>
    </View>
  );
}

function DateChip({ iso, size = 44 }) {
  const c = useColors();
  const d = new Date(`${iso}T00:00:00`);
  return (
    <View style={[styles.dateChip, { width: size, height: size, backgroundColor: c.goldSoft }]}>
      <Text style={{ color: c.goldText, fontSize: size > 40 ? 16 : 14, fontWeight: '800' }}>{d.getDate()}</Text>
      <Text style={{ color: c.goldText, fontSize: 9.5, fontWeight: '700' }}>
        {d.toLocaleDateString([], { month: 'short' }).toUpperCase()}
      </Text>
    </View>
  );
}

/** One leave type: name + code, days left of the entitlement, a bar and used / on hold. */
function LeaveBox({ line: l, style }) {
  const c = useColors();
  return (
    <View style={[styles.box, { borderColor: c.border }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
        <Text numberOfLines={2} style={{ flex: 1, color: c.text, fontSize: 13, fontWeight: '600' }}>
          {l.name}
        </Text>
        {l.code ? <Text style={{ color: c.muted, fontSize: 10.5, fontWeight: '700', marginTop: 2 }}>{l.code}</Text> : null}
      </View>
      <Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>
        {round(l.available)}
        <Text style={{ color: c.muted, fontSize: 12, fontWeight: '500' }}>
          {l.entitled ? ` of ${round(l.entitled)} left` : ' left'}
        </Text>
      </Text>
      <Progress value={l.entitled ? l.available / l.entitled : 0} />
      <Text numberOfLines={1} style={{ color: c.muted, fontSize: 11.5 }}>
        {round(l.used)} used{l.pending ? ` · ${round(l.pending)} on hold` : ''}
      </Text>
    </View>
  );
}

/** The next two holidays, in the free space beside the leave box. Opens the holiday calendar. */
function HolidaysBox({ holidays }) {
  const c = useColors();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/holidays')}
      accessibilityRole="button"
      accessibilityLabel="Upcoming holidays, see all"
      style={({ pressed }) => [styles.box, { flex: 1, borderColor: c.border, opacity: pressed ? 0.85 : 1 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: 13, fontWeight: '600' }}>
          Upcoming holidays
        </Text>
        <Ionicons name="chevron-forward" size={13} color={c.muted} />
      </View>
      {holidays.slice(0, 2).map((h) => (
        <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <DateChip iso={h.date} size={36} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ color: c.text, fontWeight: '600', fontSize: 12.5 }}>
              {h.name}
            </Text>
            <Text numberOfLines={1} style={{ color: c.muted, fontSize: 11 }}>
              {daysAway(h.date)}
            </Text>
          </View>
        </View>
      ))}
    </Pressable>
  );
}

/** Today's punch status (GET /attendance/today) with a button to the punch card. */
function TodayCard({ query }) {
  const c = useColors();
  const router = useRouter();
  const error = isNoEmployeeProfile(query.error) ? null : query.error;
  const t = query.data;
  const punchedIn = Boolean(t?.is_punched_in);
  const punches = t?.today_punches ?? [];
  const open = [...punches].reverse().find((x) => !x.out_time);
  const lastOut = [...punches].reverse().find((x) => x.out_time);
  const checkIn = punchedIn ? fmtTime(open?.in_time ?? t?.active_punch?.punch_in) : fmtTime(punches[0]?.in_time);
  const missed = t?.missed_punch_outs?.length ?? 0;
  const [statusFg, statusBg] = punchedIn
    ? PRESENT[c.isDark ? 'dark' : 'light']
    : t?.locked
      ? [c.goldText, c.goldSoft]
      : [c.muted, c.mutedBg];
  return (
    <Panel style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <View style={{ gap: 2 }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>Today</Text>
          <Text style={{ color: c.muted, fontSize: 12 }}>
            {new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' })}
          </Text>
        </View>
        {!query.isLoading && !error ? (
          <View style={[styles.status, { backgroundColor: statusBg }]}>
            <View style={[styles.dot, { backgroundColor: statusFg }]} />
            <Text style={{ color: statusFg, fontSize: 12, fontWeight: '700' }}>
              {punchedIn ? 'Checked in' : t?.locked ? 'Locked' : 'Not checked in'}
            </Text>
          </View>
        ) : null}
      </View>

      <Clock />

      {query.isLoading ? (
        <Skeleton height={62} radius={12} />
      ) : error ? (
        <ErrorText>{errorMessage(error, 'Could not load today’s status.')}</ErrorText>
      ) : (
        <View style={{ flexDirection: 'row', gap: GAP }}>
          <TimeBox icon="log-in-outline" label="Check in" value={checkIn} />
          <TimeBox icon="log-out-outline" label="Check out" value={punchedIn ? '—' : fmtTime(lastOut?.out_time)} />
        </View>
      )}

      {t?.shift ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="briefcase-outline" size={13} color={c.muted} />
          <Text style={{ color: c.muted, fontSize: 12.5 }}>
            {t.shift.name} · {fmtTime(t.shift.start)} – {fmtTime(t.shift.end)}
          </Text>
        </View>
      ) : null}

      {missed ? (
        <Pressable
          onPress={() => router.push('/attendance/regularisation')}
          style={({ pressed }) => [
            styles.notice,
            { backgroundColor: c.goldSoft, borderColor: c.goldSoft, opacity: pressed ? 0.85 : 1 },
          ]}>
          <Ionicons name="warning-outline" size={14} color={c.goldText} />
          <Text style={{ flex: 1, color: c.goldText, fontSize: 12.5, fontWeight: '600' }}>
            {missed} missed punch-out{missed > 1 ? 's' : ''} — regularise
          </Text>
          <Ionicons name="chevron-forward" size={14} color={c.goldText} />
        </Pressable>
      ) : null}

      <Button
        title={punchedIn ? 'Go to punch out' : 'Go to punch in'}
        variant={punchedIn ? 'outline' : 'primary'}
        onPress={() => router.navigate({ pathname: '/attendance', params: { section: 'mark' } })}
      />
    </Panel>
  );
}

/** Self-service dashboard (my attendance, leave, holidays and quick actions). */
export default function SelfDashboard() {
  const c = useColors();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { hasModule } = useAccess();
  const me = useSession((s) => s.me);
  const p = profileOf(me);

  const today = useQuery({ queryKey: ['attendance', 'today'], queryFn: getTodayStatus });
  const summary = useQuery({ queryKey: ['attendance', 'my-summary'], queryFn: () => getMySummary() });
  const balances = useQuery({
    queryKey: ['leave', 'balances', 'me'],
    queryFn: () => getMyBalances(),
    enabled: hasModule('leave'),
  });
  const holidays = useQuery({
    queryKey: ['holidays', 'employee'],
    queryFn: () => loadEmployeeHolidays(),
    enabled: hasModule('attendance', 'leave'),
  });
  const extras = useDashboardExtras({ me, enabled: true, hasModule });
  const queries = [
    ...extras.queries,
    today,
    summary,
    ...(hasModule('leave') ? [balances] : []),
    ...(hasModule('attendance', 'leave') ? [holidays] : []),
  ];
  const refreshing = queries.some((q) => q.isRefetching);
  const onRefresh = () => queries.forEach((q) => q.refetch());

  // Like the web dashboard: no linked employee record (403 "No employee profile") → empty values, no error.
  const noProfile = isNoEmployeeProfile(today.error) || isNoEmployeeProfile(summary.error);
  const s = summary.data;
  const name = displayName(me);
  const subtitle = [p.designation, p.department, p.branch_name].filter(Boolean).join(' · ') || p.company_name || '';

  const todayIso = localIso();
  const holidaysOn = hasModule('attendance', 'leave');
  const upcoming = (holidays.data ?? []).filter((h) => h.date >= todayIso).slice(0, 4);

  const leaveOn = hasModule('leave');
  const leave = leaveOn ? balanceLines(balances.data) : [];
  const leaveTotal = leave.reduce((sum, l) => sum + l.entitled, 0);
  const leaveLeft = leaveTotal - leave.reduce((sum, l) => sum + l.used + l.pending, 0);
  // Room inside the leave card: one box leaves space for the next holidays; boxes that fit share the width;
  // more than fit scroll sideways.
  const inner = width - PANEL_INSET;
  const boxesWidth = leave.length * LEAVE_BOX + Math.max(0, leave.length - 1) * GAP;
  const holidaysBeside = leave.length > 0 && upcoming.length > 0 && inner - boxesWidth - GAP >= HOLIDAYS_MIN;
  const boxesFit = boxesWidth <= inner;

  const present = PRESENT[c.isDark ? 'dark' : 'light'][0];
  const absent = ABSENT[c.isDark ? 'dark' : 'light'][0];

  const actions = [
    { icon: 'airplane-outline', label: 'Apply leave', href: '/leave/apply', show: leaveOn },
    { icon: 'calendar-outline', label: 'History', href: '/attendance/history', show: hasModule('attendance') },
    { icon: 'time-outline', label: 'Regularise', href: '/attendance/regularisation', show: hasModule('attendance') },
    // Web: /emp/timesheets belongs to no module (module-routes.json) — offered without the attendance module.
    { icon: 'document-text-outline', label: 'Timesheets', href: '/timesheets', show: true },
    { icon: 'wallet-outline', label: 'Payslips', href: '/payslips', show: hasModule('payroll') },
    // Web module-routes.json: /emp/holidays needs the attendance module.
    { icon: 'sunny-outline', label: 'Holidays', href: '/holidays', show: hasModule('attendance') },
    { icon: 'folder-open-outline', label: 'Documents', href: '/documents', show: hasModule('documents') },
    { icon: 'chatbubble-ellipses-outline', label: 'Grievance', href: '/complaints', show: hasModule('helpdesk') },
  ].filter((a) => a.show);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} colors={[c.primary]} />}>
        {/* Top bar: menu, help, alerts */}
        <View style={styles.topBar}>
          <MenuButton />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <HelpAlerts light={false} />
          </View>
        </View>

        {/* Greeting */}
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <MyAvatar size={52} fill={c.mutedBg} textColor={c.text} borderColor={c.border} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ color: c.text, fontSize: 21, fontWeight: '800' }}>
                {greeting()}, {name.split(' ')[0]}
              </Text>
              {subtitle ? (
                <Text numberOfLines={2} style={{ color: c.muted, fontSize: 13, marginTop: 2 }}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <InfoChip icon="time-outline" label="Shift" value={today.data?.shift?.name ?? '—'} />
            <InfoChip icon="person-outline" label="Manager" value={extras.managerName ?? '—'} />
          </View>
        </View>

        {noProfile ? (
          <Panel>
            <Muted style={{ textAlign: 'center', fontSize: 13 }}>Your employee profile is not linked yet — ask HR.</Muted>
          </Panel>
        ) : null}

        <TodayCard query={today} />

        <DashboardKpis summary={s} balances={balances.data} payslips={extras.payslips} />

        {/* This month */}
        {hasModule('attendance') ? (
          <DashPanel
            title="This month"
            subtitle={
              s ? `${monthName(s.period)}${s.working_days != null ? ` · ${s.working_days} working days` : ''}` : monthName()
            }
            action="History"
            onAction={() => router.push('/attendance/history')}>
            {summary.isLoading ? (
              <Skeleton height={150} radius={12} />
            ) : summary.error && !noProfile ? (
              <ErrorText>{errorMessage(summary.error, 'Could not load this month’s attendance.')}</ErrorText>
            ) : (
              <View style={styles.grid2}>
                <MonthStat icon="checkmark-circle-outline" color={present} label="Present" value={s?.present_days} />
                <MonthStat icon="close-circle-outline" color={absent} label="Absent" value={s?.absent_days} />
                <MonthStat icon="airplane-outline" color={c.goldText} label="On leave" value={s?.leave_days} />
                <MonthStat icon="alarm-outline" label="Late marks" value={s?.late_marks} />
                <MonthStat icon="hourglass-outline" label="Avg hours" value={hours(s?.avg_work_hours)} />
                <MonthStat icon="flash-outline" label="Overtime" value={hours(s?.overtime_hours)} />
              </View>
            )}
          </DashPanel>
        ) : null}

        {/* Quick actions */}
        {actions.length ? (
          <DashPanel title="Quick actions">
            <View style={styles.qaGrid}>
              {actions.map((a) => (
                <Pressable
                  key={a.href}
                  onPress={() => router.push(a.href)}
                  style={({ pressed }) => [styles.qa, { opacity: pressed ? 0.7 : 1 }]}>
                  <View style={[styles.qaIcon, { backgroundColor: c.mutedBg }]}>
                    <Ionicons name={a.icon} size={20} color={c.text} />
                  </View>
                  <Text numberOfLines={1} style={{ color: c.text, fontSize: 11.5, fontWeight: '500' }}>
                    {a.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </DashPanel>
        ) : null}

        {/* Leave balance (with the next holidays beside a single leave box) */}
        {leave.length ? (
          <DashPanel
            title={holidaysBeside ? 'Leave & holidays' : 'Leave balance'}
            subtitle={`${round(leaveLeft)} of ${round(leaveTotal)} days left this year`}
            action="Apply leave"
            onAction={() => router.push('/leave/apply')}>
            {holidaysBeside ? (
              <View style={{ flexDirection: 'row', gap: GAP }}>
                {leave.map((l) => (
                  <LeaveBox key={`${l.code}-${l.name}`} line={l} style={{ width: LEAVE_BOX }} />
                ))}
                <HolidaysBox holidays={upcoming} />
              </View>
            ) : boxesFit ? (
              <View style={{ flexDirection: 'row', gap: GAP }}>
                {leave.map((l) => (
                  <LeaveBox key={`${l.code}-${l.name}`} line={l} style={{ flex: 1 }} />
                ))}
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: GAP }}>
                {leave.map((l) => (
                  <LeaveBox key={`${l.code}-${l.name}`} line={l} style={{ width: LEAVE_BOX }} />
                ))}
              </ScrollView>
            )}
          </DashPanel>
        ) : null}

        {/* Upcoming holidays (unless already shown beside the leave box) */}
        {holidaysOn && holidays.data && !holidaysBeside ? (
          <DashPanel title="Upcoming holidays" action="See all" onAction={() => router.push('/holidays')}>
            {upcoming.length ? (
              <View style={{ gap: 12 }}>
                {upcoming.map((h) => {
                  const d = new Date(`${h.date}T00:00:00`);
                  return (
                    <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <DateChip iso={h.date} />
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>
                          {h.name}
                        </Text>
                        <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
                          {[d.toLocaleDateString([], { weekday: 'long' }), h.type, h.paid ? 'Paid' : 'Unpaid']
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      </View>
                      <Text style={{ color: c.muted, fontSize: 12 }}>{daysAway(h.date)}</Text>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Muted style={{ fontSize: 13 }}>No upcoming holidays.</Muted>
            )}
          </DashPanel>
        ) : null}

        <AppraisalOutcomeCard />
        <NoticesCard />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    maxWidth: '100%',
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  timeBox: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  monthStat: { flexBasis: '47%', flexGrow: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  qaGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  qa: { width: '25%', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 2 },
  qaIcon: { width: 46, height: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  box: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  dateChip: { borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
