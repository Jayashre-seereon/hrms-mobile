/**
 * Employee dashboard (Home tab), top to bottom: a navbar that stays on top (only ☰, the company logo and the alerts
 * bell), my photo with the greeting, my name and designation, pills for manager / employee ID, quick actions, today's
 * punch card with a live "time worked today" timer, My Overview (this month: present, absent, average hours, overtime),
 * a holiday calendar, leave balance, then promotion and notices when there are any. Everything comes from the server.
 * Neutral cards; colour only on icons that carry a meaning (present green, absent red, holidays orange — fixed, not the
 * company colour).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getMySummary, getTodayStatus, punchIn, punchOut } from '@/api/attendance';
import { loadEmployeeHolidays } from '@/api/holidays';
import { getMyBalances } from '@/api/leave';
import { HolidayMonth } from '@/features/dashboard/HolidayMonth';
import Panel from '@/features/dashboard/Panel';
import { GeofenceNotice, useOfficeGeofence } from '@/features/self/OfficeGeofence';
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
import { BrandLogo } from '@/ui/BrandLogo';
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
/** 15130 → "04:12:10". */
const stopwatch = (secs) => {
  const s = Math.max(0, Math.floor(secs));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
};
/**
 * A server date-time ("2026-12-22T04:28:00.123456+00:00") in ms. Fractions are cut to milliseconds, which every JS
 * engine parses; a time without a zone is UTC, as the server stores it.
 */
function instantMs(v) {
  if (!v) return NaN;
  const s = String(v).trim().replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1');
  return Date.parse(/(Z|[+-]\d{2}:?\d{2})$/i.test(s) ? s : `${s}Z`);
}
/** A punch's date and "HH:MM:SS" in ms. The server sends punch times in India time. */
const istMs = (date, time) => (date && time ? Date.parse(`${date}T${String(time).slice(0, 8)}+05:30`) : NaN);
/**
 * Seconds worked today: each closed punch (in → out, the server's own hours: no break taken off) plus the open punch
 * up to `nowMs`. A missed punch-out counts nothing until it is regularised.
 */
function workedSeconds(t, nowMs) {
  const punches = t?.today_punches ?? [];
  let total = 0;
  for (const p of punches) {
    if (!p.out_time) continue;
    const from = istMs(p.date, p.in_time);
    const to = istMs(p.out_date || p.date, p.out_time);
    total += Number.isFinite(from) && Number.isFinite(to) && to >= from ? (to - from) / 1000 : (Number(p.hours) || 0) * 3600;
  }
  if (t?.is_punched_in) {
    let start = instantMs(t.active_punch?.punch_in);
    if (!Number.isFinite(start)) {
      const open = [...punches].reverse().find((x) => !x.out_time);
      start = istMs(open?.date, open?.in_time);
    }
    if (Number.isFinite(start)) total += Math.max(0, (nowMs - start) / 1000);
  }
  return Math.floor(total);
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

/** A pill under my name: icon, a muted label and the value (Manager, Emp ID). Hidden when there is no value. */
function InfoPill({ icon, label, value }) {
  const c = useColors();
  if (!value) return null;
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.pill, { backgroundColor: c.card, borderColor: c.border }]}>
      <Ionicons name={icon} size={14} color={c.primary} />
      <Text style={{ color: c.muted, fontSize: 12 }}>{label}</Text>
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 12.5, fontWeight: '700', flexShrink: 1 }}>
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
 * Time worked today, in a soft box: ticks every second from the punch-in and stops at the punch-out (the total of
 * today's punches then stays). The green dot blinks while it runs.
 */
function WorkTimer({ today: t }) {
  const c = useColors();
  const running = Boolean(t?.is_punched_in);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return undefined;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  const secs = workedSeconds(t, nowMs);
  const punches = t?.today_punches ?? [];
  const open = [...punches].reverse().find((x) => !x.out_time);
  const lastOut = [...punches].reverse().find((x) => x.out_time);
  const [green] = tone(c, 'green');
  const note = running
    ? `Running since ${fmtTime(open?.in_time ?? t?.active_punch?.punch_in)}`
    : lastOut
      ? `Stopped at ${fmtTime(lastOut.out_time)}`
      : 'Starts when you punch in';
  return (
    <View
      accessible
      accessibilityLabel={`Time worked today ${stopwatch(secs)}. ${note}`}
      style={[styles.timer, { backgroundColor: c.mutedBg }]}>
      <Text style={{ color: c.muted, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6 }}>TIME WORKED TODAY</Text>
      <Text
        style={{
          color: secs || running ? c.text : c.muted,
          fontSize: 40,
          lineHeight: 48,
          fontWeight: '800',
          letterSpacing: -0.5,
          fontVariant: ['tabular-nums'],
        }}>
        {stopwatch(secs)}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {running ? <View style={[styles.dot, { backgroundColor: green, opacity: secs % 2 ? 1 : 0.3 }]} /> : null}
        <Text numberOfLines={1} style={{ color: running ? green : c.muted, fontSize: 12.5, fontWeight: '600' }}>
          {note}
        </Text>
      </View>
    </View>
  );
}

/**
 * The Today card's Punch in / Punch out (a manual punch, as on Attendance → Mark attendance). With an office geofence
 * it shows only within it and sends the position; outside it, or while the position is unknown, the reason shows.
 */
function PunchButton({ today: t }) {
  const c = useColors();
  const qc = useQueryClient();
  const { fence, retry, openSettings, punchFields } = useOfficeGeofence(t?.geofence);
  const punchedIn = Boolean(t?.is_punched_in);
  const punch = useMutation({
    mutationFn: () =>
      punchedIn
        ? punchOut(punchFields)
        : punchIn({ source: 'MANUAL', device_id: null, location_name: 'Self-marked · Mobile app', ...punchFields }),
    onSuccess: (rec) => {
      const at = String((punchedIn ? rec?.out_time : rec?.in_time) ?? '').slice(0, 5) || 'now';
      const hours = punchedIn && rec?.hours != null ? ` · ${Number(rec.hours).toFixed(2)} h` : '';
      const done = rec?.warning?.startsWith('Duplicate')
        ? rec.warning
        : `Punched ${punchedIn ? 'out' : 'in'} at ${at}${hours}${rec?.warning ? `\n\n${rec.warning}` : ''}`;
      Alert.alert('Attendance', done);
      qc.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) =>
      Alert.alert(
        'Attendance',
        err?.response?.status === 423
          ? 'Attendance for this month is locked.'
          : errorMessage(err, `Failed to punch ${punchedIn ? 'out' : 'in'}`),
      ),
  });

  if (!fence.canPunch) return <GeofenceNotice fence={fence} onRetry={retry} onSettings={openSettings} />;
  return (
    <View style={{ gap: 6 }}>
      <Button
        title={punchedIn ? 'Punch out' : 'Punch in'}
        icon={punchedIn ? 'log-out-outline' : 'log-in-outline'}
        variant={punchedIn ? 'outline' : 'primary'}
        onPress={() => punch.mutate()}
        loading={punch.isPending}
        disabled={!t || Boolean(t.locked)}
        style={{ height: 42, borderRadius: 12 }}
      />
      {fence.status === 'inside' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <Ionicons name="location-outline" size={12} color={c.muted} />
          <Text numberOfLines={1} style={{ color: c.muted, fontSize: 11.5 }}>
            {fence.detail}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Today's punch card (GET /attendance/today): the date with the status pill, the live time-worked timer, where now is
 * in the shift, check in / check out and the punch button (only within the office geofence). A soft shadow and no border in light mode; a
 * hairline border in dark mode, where a shadow does not show.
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
  const progress = shiftProgress(t?.shift, now);
  return (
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>Today</Text>
          <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
            {now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
        </View>
        {!query.isLoading && !error ? (
          <View style={[styles.status, { backgroundColor: statusBg }]}>
            <View style={[styles.dot, { backgroundColor: statusFg }]} />
            <Text style={{ color: statusFg, fontSize: 12, fontWeight: '700' }}>
              {punchedIn ? 'Checked in' : t?.locked ? 'Locked' : lastOut ? 'Checked out' : 'Not checked in'}
            </Text>
          </View>
        ) : null}
      </View>

      {query.isLoading ? <Skeleton height={112} radius={16} /> : !error ? <WorkTimer today={t} /> : null}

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

      {error ? null : <PunchButton today={t} />}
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
  const [scrolled, setScrolled] = useState(false);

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
      {/* Navbar, outside the scroll so it stays on top: only the ☰ sidebar, the company logo (no name; the product logo
          when the company has none) and the alerts bell. A hairline under it once the page scrolls. */}
      <View style={[styles.navbar, { backgroundColor: c.background, borderBottomColor: scrolled ? c.border : 'transparent' }]}>
        <MenuButton />
        <View style={{ flex: 1, minWidth: 0 }}>
          <BrandLogo title={false} name={false} size={34} />
        </View>
        <HelpAlerts light={false} help={false} />
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > 2;
          if (past !== scrolled) setScrolled(past);
        }}
        scrollEventThrottle={32}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} colors={[c.primary]} />}>
        {/* Under the navbar: my photo in a ring in the company colour, the greeting, my name and designation ·
            department (opens Profile); then manager and employee ID as labelled pills on one row (each hidden when
            empty) */}
        <View style={{ gap: 14 }}>
          <Pressable
            onPress={() => router.navigate('/profile')}
            accessibilityRole="button"
            accessibilityLabel={`${name}, open my profile`}
            style={({ pressed }) => [styles.hello, { opacity: pressed ? 0.8 : 1 }]}>
            <View style={[styles.avatarRing, { borderColor: c.primary }]}>
              <MyAvatar size={58} fill={c.primarySoft} textColor={c.primary} borderColor={c.background} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <Text numberOfLines={1} style={{ color: c.muted, fontSize: 13.5 }}>
                {greeting()} 👋
              </Text>
              <Text numberOfLines={1} style={{ color: c.text, fontSize: 21, fontWeight: '800', letterSpacing: -0.3 }}>
                {name}
              </Text>
              {subtitle ? (
                <Text numberOfLines={1} style={{ color: c.muted, fontSize: 13, fontWeight: '500' }}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </Pressable>
          {extras.managerName || p.employee_code ? (
            <View style={styles.pills}>
              <InfoPill icon="person-outline" label="Manager" value={extras.managerName} />
              <InfoPill icon="id-card-outline" label="Emp ID" value={p.employee_code} />
            </View>
          ) : null}
        </View>

        {noProfile ? (
          <Panel>
            <Muted style={{ textAlign: 'center', fontSize: 13 }}>Your employee profile is not linked yet — ask HR.</Muted>
          </Panel>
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

        {/* Punch in / out with the live time-worked timer */}
        <TodaySection query={today} />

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
            action="My leave"
            onAction={() => router.push('/leave')}>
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
  body: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 32, gap: 14 },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  homeCard: {
    borderRadius: 22,
    padding: 16,
    gap: 14,
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  hello: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarRing: { borderWidth: 2, borderRadius: 34 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  timer: { alignItems: 'center', gap: 2, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 12 },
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
