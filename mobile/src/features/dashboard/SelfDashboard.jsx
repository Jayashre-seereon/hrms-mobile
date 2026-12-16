/**
 * Employee dashboard (Home tab), top to bottom: greeting header with shift / manager / employee ID, today's punch card,
 * My Overview (this month: present, absent, average hours, overtime), quick actions, a holiday calendar, leave balance,
 * then promotion and notices when there are any. Everything comes from the server. Neutral cards; colour only on
 * icons that carry a meaning (present green, absent red, holidays orange — fixed, not the company colour).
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
import { HolidayMonth } from '@/features/dashboard/HolidayMonth';
import Panel from '@/features/dashboard/Panel';
import {
  AppraisalOutcomeCard,
  balanceLines,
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
import { MenuButton } from '@/ui/SideMenu';
import { MyAvatar } from '@/ui/MyAvatar';
import { isNoEmployeeProfile } from '@/ui/NoEmployeeProfile';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';

const num = (v) => (v == null || Number.isNaN(Number(v)) ? null : Number(v));
const oneDecimal = (v) => (num(v) == null ? null : Number(v).toFixed(1));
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
/** Days from today to a YYYY-MM-DD date: "today", "tomorrow", "in 10 days". */
function daysAway(isoDate) {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const now = new Date();
  const diff = Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
  return diff <= 0 ? 'today' : diff === 1 ? 'tomorrow' : `in ${diff} days`;
}

const GAP = 10;
// Leave boxes share the row when each can be at least this wide; otherwise they scroll sideways.
const LEAVE_BOX = 140;
// Screen padding (16 + 16) + card padding (16 + 16) + card border (1 + 1).
const PANEL_INSET = 66;

/** The current time, refreshed every 15 seconds. */
function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
}
/** "12:08 PM" → { main: '12:08', suffix: 'PM' } (any locale's am / pm marker). */
function splitTime(d) {
  const t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const m = /^(.*?)\s*([AaPp]\.?\s?[Mm]\.?)$/.exec(t);
  return m ? { main: m[1], suffix: m[2].replace(/[.\s]/g, '').toUpperCase() } : { main: t, suffix: '' };
}
/** Minutes after midnight of "09:00", "09:00:00" or a date-time; null when there is no time in it. */
const minutesOf = (v) => {
  const m = /(\d{1,2}):(\d{2})/.exec(String(v ?? ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const span = (mins) => (mins >= 60 ? `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}` : `${mins}m`);
/** Where now is inside today's shift: { ratio 0..1, label "Starts in 1h 10m" / "4h 12m left" / "Shift over" }. */
function shiftProgress(shift, now) {
  const start = minutesOf(shift?.start);
  let end = minutesOf(shift?.end);
  if (start == null || end == null) return null;
  if (end <= start) end += 1440; // night shift
  let cur = now.getHours() * 60 + now.getMinutes();
  if (cur < start && cur + 1440 <= end) cur += 1440; // after midnight, still inside a night shift
  const ratio = Math.min(1, Math.max(0, (cur - start) / (end - start)));
  const label = cur < start ? `Starts in ${span(start - cur)}` : cur >= end ? 'Shift over' : `${span(end - cur)} left`;
  return { ratio, label };
}

/** A soft filled pill in the home card: icon and value (Manager, Employee ID). Hidden when there is no value. */
function InfoPill({ icon, label, value }) {
  const c = useColors();
  if (!value) return null;
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={[styles.pill, { backgroundColor: c.mutedBg }]}>
      <Ionicons name={icon} size={14} color={c.primary} />
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 12.5, fontWeight: '600', flexShrink: 1 }}>
        {value}
      </Text>
    </View>
  );
}

/** Check in / Check out: tinted icon, label, time. */
function TimeBox({ icon, toneName, label, value }) {
  const c = useColors();
  const [fg, bg] = tone(c, toneName);
  return (
    <View style={[styles.timeBox, { backgroundColor: c.background, borderColor: c.border }]}>
      <View style={[styles.timeIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={14} color={fg} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ color: c.muted, fontSize: 11 }}>
          {label}
        </Text>
        <Text numberOfLines={1} style={{ color: c.text, fontSize: 14, fontWeight: '800' }}>
          {value}
        </Text>
      </View>
    </View>
  );
}

/**
 * A My Overview card: neutral background, the label with a tinted icon bubble, the big number (with its unit) and an
 * optional bar (share of the working days) in the tone colour, and a short note. Opens the attendance history.
 */
function OverviewTile({ icon, toneName, label, value, unit, ratio, note, onPress }) {
  const c = useColors();
  const [fg, bg] = tone(c, toneName);
  const shown = value != null && value !== '';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${shown ? `${value}${unit ?? ''}` : 'not available'}`}
      style={({ pressed }) => [
        styles.overview,
        { backgroundColor: c.background, borderColor: c.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      <View style={styles.overviewHead}>
        <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: 12.5, fontWeight: '700' }}>
          {label}
        </Text>
        <View style={[styles.bubble, { backgroundColor: bg }]}>
          <Ionicons name={icon} size={14} color={fg} />
        </View>
      </View>
      <Text numberOfLines={1} style={{ color: fg, fontSize: 24, fontWeight: '800', letterSpacing: -0.4 }}>
        {shown ? value : '—'}
        {shown && unit ? <Text style={{ fontSize: 12.5, fontWeight: '700' }}>{unit}</Text> : null}
      </Text>
      {ratio != null ? (
        <View style={[styles.track, { backgroundColor: c.mutedBg }]}>
          <View style={[styles.fill, { backgroundColor: fg, width: `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%` }]} />
        </View>
      ) : null}
      {note ? (
        <Text numberOfLines={1} style={{ color: c.muted, fontSize: 11, fontWeight: '500' }}>
          {note}
        </Text>
      ) : null}
    </Pressable>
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

/**
 * Today's punch status (GET /attendance/today), the lower half of the home card: the date, the time with the status
 * pill, where now is in the shift, check in / check out and a button to the punch card.
 */
function TodaySection({ query }) {
  const c = useColors();
  const router = useRouter();
  const now = useNow();
  const error = isNoEmployeeProfile(query.error) ? null : query.error;
  const t = query.data;
  const punchedIn = Boolean(t?.is_punched_in);
  const punches = t?.today_punches ?? [];
  const open = [...punches].reverse().find((x) => !x.out_time);
  const lastOut = [...punches].reverse().find((x) => x.out_time);
  const checkIn = punchedIn ? fmtTime(open?.in_time ?? t?.active_punch?.punch_in) : fmtTime(punches[0]?.in_time);
  const missed = t?.missed_punch_outs?.length ?? 0;
  const [statusFg, statusBg] = punchedIn ? tone(c, 'green') : t?.locked ? [c.goldText, c.goldSoft] : [c.muted, c.mutedBg];
  const time = splitTime(now);
  const progress = shiftProgress(t?.shift, now);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="calendar-clear-outline" size={14} color={c.primary} />
          <Text numberOfLines={1} style={{ flex: 1, color: c.muted, fontSize: 12.5, fontWeight: '600' }}>
            Today · {now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' })}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
            <Text style={{ color: c.text, fontSize: 36, lineHeight: 42, fontWeight: '800', letterSpacing: -0.8 }}>
              {time.main}
            </Text>
            {time.suffix ? (
              <Text style={{ color: c.muted, fontSize: 14, fontWeight: '700', marginBottom: 7 }}>{time.suffix}</Text>
            ) : null}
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
      </View>

      {t?.shift ? (
        <View style={{ gap: 7 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="briefcase-outline" size={14} color={c.muted} />
            <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: 13, fontWeight: '600' }}>
              {t.shift.name}
            </Text>
            {progress ? <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600' }}>{progress.label}</Text> : null}
          </View>
          {progress ? (
            <View style={[styles.shiftTrack, { backgroundColor: c.mutedBg }]}>
              <View style={[styles.shiftFill, { backgroundColor: c.primary, width: `${Math.round(progress.ratio * 100)}%` }]} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: c.muted, fontSize: 11.5 }}>{fmtTime(t.shift.start)}</Text>
            <Text style={{ color: c.muted, fontSize: 11.5 }}>{fmtTime(t.shift.end)}</Text>
          </View>
        </View>
      ) : null}

      {query.isLoading ? (
        <Skeleton height={52} radius={14} />
      ) : error ? (
        <ErrorText>{errorMessage(error, 'Could not load today’s status.')}</ErrorText>
      ) : (
        <View style={{ flexDirection: 'row', gap: GAP }}>
          <TimeBox icon="log-in-outline" toneName="green" label="Check in" value={checkIn} />
          <TimeBox
            icon="log-out-outline"
            toneName="orange"
            label="Check out"
            value={punchedIn ? '—' : fmtTime(lastOut?.out_time)}
          />
        </View>
      )}

      {missed ? (
        <Pressable
          onPress={() => router.push('/attendance/regularisation')}
          style={({ pressed }) => [styles.notice, { backgroundColor: c.goldSoft, opacity: pressed ? 0.85 : 1 }]}>
          <Ionicons name="warning-outline" size={14} color={c.goldText} />
          <Text style={{ flex: 1, color: c.goldText, fontSize: 12.5, fontWeight: '600' }}>
            {missed} missed punch-out{missed > 1 ? 's' : ''} — regularise
          </Text>
          <Ionicons name="chevron-forward" size={14} color={c.goldText} />
        </Pressable>
      ) : null}

      <Button
        title={punchedIn ? 'Go to punch out' : 'Go to punch in'}
        icon="finger-print-outline"
        variant={punchedIn ? 'outline' : 'primary'}
        onPress={() => router.navigate({ pathname: '/attendance', params: { section: 'mark' } })}
        style={{ height: 42, borderRadius: 12 }}
      />
    </View>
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
  const workDays = num(s?.working_days);
  const openHistory = () => router.push('/attendance/history');
  const name = displayName(me);
  const subtitle = [p.designation, p.department].filter(Boolean).join(' · ') || p.company_name || '';

  const holidaysOn = hasModule('attendance', 'leave');
  const nextHoliday = (holidays.data ?? []).find((h) => h.date >= localIso());

  const leaveOn = hasModule('leave');
  const leave = leaveOn ? balanceLines(balances.data) : [];
  const leaveTotal = leave.reduce((sum, l) => sum + l.entitled, 0);
  const leaveLeft = leaveTotal - leave.reduce((sum, l) => sum + l.used + l.pending, 0);
  // Boxes that fit share the card's width; more than fit scroll sideways.
  const inner = width - PANEL_INSET;
  const boxesFit = leave.length * LEAVE_BOX + Math.max(0, leave.length - 1) * GAP <= inner;

  const actions = [
    { icon: 'airplane-outline', tone: 'orange', label: 'Apply leave', href: '/leave/apply', show: leaveOn },
    { icon: 'calendar-outline', tone: 'blue', label: 'History', href: '/attendance/history', show: hasModule('attendance') },
    { icon: 'time-outline', tone: 'teal', label: 'Regularise', href: '/attendance/regularisation', show: hasModule('attendance') },
    // Web: /emp/timesheets belongs to no module (module-routes.json) — offered without the attendance module.
    { icon: 'document-text-outline', tone: 'slate', label: 'Timesheets', href: '/timesheets', show: true },
    { icon: 'wallet-outline', tone: 'violet', label: 'Payslips', href: '/payslips', show: hasModule('payroll') },
    // Web module-routes.json: /emp/holidays needs the attendance module.
    { icon: 'sunny-outline', tone: 'gold', label: 'Holidays', href: '/holidays', show: hasModule('attendance') },
    { icon: 'folder-open-outline', tone: 'blue', label: 'Documents', href: '/documents', show: hasModule('documents') },
    { icon: 'chatbubble-ellipses-outline', tone: 'teal', label: 'Grievance', href: '/complaints', show: hasModule('helpdesk') },
  ].filter((a) => a.show);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} colors={[c.primary]} />}>
        {/* Top bar: the ☰ sidebar on the left, help and alerts on the right */}
        <View style={styles.topBar}>
          <MenuButton />
          <View style={{ flex: 1 }} />
          <HelpAlerts light={false} />
        </View>

        {/* Home card: photo, greeting, name, designation · department, manager and ID pills; a divider; then today's
            punch status (the shift name shows in the shift row there). Soft shadow and no border in light mode; a
            hairline border in dark mode, where a shadow does not show. */}
        <View
          style={[
            styles.homeCard,
            {
              backgroundColor: c.card,
              shadowColor: c.primaryDark,
              borderWidth: c.isDark ? StyleSheet.hairlineWidth : 0,
              borderColor: c.border,
            },
          ]}>
          <Pressable
            onPress={() => router.navigate('/profile')}
            accessibilityRole="button"
            accessibilityLabel="Open my profile"
            style={({ pressed }) => [styles.header, { opacity: pressed ? 0.8 : 1 }]}>
            <View style={[styles.avatarRing, { borderColor: c.primarySoft }]}>
              <MyAvatar size={56} fill={c.mutedBg} textColor={c.text} borderColor={c.card} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ color: c.muted, fontSize: 13 }}>
                {greeting()} 👋
              </Text>
              <Text numberOfLines={1} style={{ color: c.text, fontSize: 21, fontWeight: '800', letterSpacing: -0.3 }}>
                {name}
              </Text>
              {subtitle ? (
                <Text numberOfLines={2} style={{ color: c.muted, fontSize: 13 }}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <View style={[styles.chevron, { backgroundColor: c.mutedBg }]}>
              <Ionicons name="chevron-forward" size={16} color={c.muted} />
            </View>
          </Pressable>
          {extras.managerName || p.employee_code ? (
            <View style={styles.pills}>
              <InfoPill icon="person-outline" label="Manager" value={extras.managerName} />
              <InfoPill icon="id-card-outline" label="Employee ID" value={p.employee_code} />
            </View>
          ) : null}
          <View style={[styles.divider, { backgroundColor: c.border }]} />
          <TodaySection query={today} />
        </View>

        {noProfile ? (
          <Panel>
            <Muted style={{ textAlign: 'center', fontSize: 13 }}>Your employee profile is not linked yet — ask HR.</Muted>
          </Panel>
        ) : null}

        {/* My Overview: this month's attendance */}
        {hasModule('attendance') ? (
          <DashPanel
            title="My Overview"
            subtitle={
              s ? `${monthName(s.period)}${s.working_days != null ? ` · ${s.working_days} working days` : ''}` : monthName()
            }
            action="History"
            onAction={() => router.push('/attendance/history')}>
            {summary.isLoading ? (
              <Skeleton height={190} radius={14} />
            ) : summary.error && !noProfile ? (
              <ErrorText>{errorMessage(summary.error, 'Could not load this month’s attendance.')}</ErrorText>
            ) : (
              <View style={styles.grid2}>
                <OverviewTile
                  icon="checkmark-circle"
                  toneName="green"
                  label="Present"
                  value={num(s?.present_days)}
                  ratio={workDays ? num(s?.present_days) / workDays : null}
                  note={workDays ? `of ${workDays} working days` : 'days this month'}
                  onPress={openHistory}
                />
                <OverviewTile
                  icon="close-circle"
                  toneName="red"
                  label="Absent"
                  value={num(s?.absent_days)}
                  ratio={workDays ? num(s?.absent_days) / workDays : null}
                  note={workDays ? `of ${workDays} working days` : 'days this month'}
                  onPress={openHistory}
                />
                <OverviewTile
                  icon="hourglass"
                  toneName="blue"
                  label="Avg hours"
                  value={oneDecimal(s?.avg_work_hours)}
                  unit=" h"
                  note="per working day"
                  onPress={openHistory}
                />
                <OverviewTile
                  icon="flash"
                  toneName="violet"
                  label="Overtime"
                  value={oneDecimal(s?.overtime_hours)}
                  unit=" h"
                  note="this month"
                  onPress={openHistory}
                />
              </View>
            )}
          </DashPanel>
        ) : null}

        {/* Quick actions */}
        {actions.length ? (
          <DashPanel title="Quick actions">
            <View style={styles.qaGrid}>
              {actions.map((a) => {
                const [fg, bg] = tone(c, a.tone);
                return (
                  <Pressable
                    key={a.href}
                    onPress={() => router.push(a.href)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.qa, { opacity: pressed ? 0.6 : 1 }]}>
                    <View style={[styles.qaIcon, { backgroundColor: bg }]}>
                      <Ionicons name={a.icon} size={21} color={fg} />
                    </View>
                    <Text numberOfLines={1} style={{ color: c.text, fontSize: 11.5, fontWeight: '600' }}>
                      {a.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </DashPanel>
        ) : null}

        {/* Holidays as a month calendar */}
        {holidaysOn && holidays.data ? (
          <DashPanel
            title="Upcoming holidays"
            subtitle={nextHoliday ? `Next: ${nextHoliday.name}, ${daysAway(nextHoliday.date)}` : 'No upcoming holidays'}
            action="See all"
            onAction={() => router.push('/holidays')}>
            <HolidayMonth holidays={holidays.data} />
          </DashPanel>
        ) : holidaysOn && holidays.isLoading ? (
          <Skeleton height={320} radius={18} />
        ) : null}

        {/* Leave balance */}
        {leave.length ? (
          <DashPanel
            title="Leave balance"
            subtitle={`${round(leaveLeft)} of ${round(leaveTotal)} days left this year`}
            action="Apply leave"
            onAction={() => router.push('/leave/apply')}>
            {boxesFit ? (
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

        <AppraisalOutcomeCard />
        <NoticesCard />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  homeCard: {
    borderRadius: 22,
    padding: 16,
    gap: 14,
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarRing: { borderWidth: 3, borderRadius: 34 },
  chevron: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: -16 },
  shiftTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  shiftFill: { height: 8, borderRadius: 4 },
  timeIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  timeBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  overview: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 16, padding: 12, gap: 4 },
  overviewHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bubble: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  track: { height: 5, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
  qaGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, rowGap: 4 },
  qa: { width: '25%', alignItems: 'center', gap: 7, paddingVertical: 6, paddingHorizontal: 2 },
  qaIcon: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  box: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
});
