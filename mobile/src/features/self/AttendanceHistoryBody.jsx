import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { getMyCalendar, getMyMonthlyHistory, getMyRegister, getMySummary } from '@/api/attendance';
import { errorMessage } from '@/lib/api';
import { Card, ErrorText, Loading, Muted } from '@/ui/components';
import { fmtTime } from '@/ui/format';
import { Segments, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const pad2 = (n) => String(n).padStart(2, '0');
const periodOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
const periodLabel = (p) => new Date(`${p}-01T00:00:00`).toLocaleDateString([], { month: 'long', year: 'numeric' });
/** Last 12 months, newest first (web: registerMonths()). */
const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const now = new Date();
  const p = periodOf(new Date(now.getFullYear(), now.getMonth() - i, 1));
  return { value: p, label: periodLabel(p) };
});
const VIEWS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
];
const LABEL = { P: 'Present', A: 'Absent', L: 'Leave', MP: 'Missed punch-out', WO: 'Week off', H: 'Holiday' };
const REGISTER_LABEL = {
  PRESENT: 'Present',
  HALF_DAY: 'Half day',
  ABSENT: 'Absent',
  LEAVE: 'Leave',
  WEEK_OFF: 'Week off',
  HOLIDAY: 'Holiday',
  MISSED_PUNCH: 'Missed punch-out',
};
const weekday = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString([], { weekday: 'short' });
/** Saturday or Sunday (web attendance-live.js isWeekend). */
const isWeekend = (iso) => [0, 6].includes(new Date(`${iso}T00:00:00`).getDay());
// Fixed status colours, not the company colour (the theme's `success` follows it): present green, absent red,
// week off gray — the same as web My Attendance. [text, background, border]
const STATUS_TONE = {
  light: {
    P: ['#047857', '#E3F5EC', '#A7E3C8'],
    A: ['#DC2626', '#FDECEC', '#F5B5B5'],
    MP: ['#DC2626', '#FDECEC', '#F5B5B5'],
    WO: ['#4B5563', '#F3F4F6', '#E5E7EB'],
  },
  dark: {
    P: ['#34D399', '#0F2E24', '#1E5A43'],
    A: ['#F87171', '#3A1517', '#6B2326'],
    MP: ['#F87171', '#3A1517', '#6B2326'],
    WO: ['#D1D5DB', '#1F2328', '#374151'],
  },
};

function Kpi({ label, value, sub }) {
  const c = useColors();
  return (
    <View style={{ flexBasis: '45%', flexGrow: 1, gap: 2 }}>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
      <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{value}</Text>
      {sub ? <Muted style={{ fontSize: 12 }}>{sub}</Muted> : null}
    </View>
  );
}


/** KPI card of one month (web My Attendance: Present, Avg. work hours, Overtime, Short hours). GET /attendance/my-summary. */
export function AttendanceKpis({ month, year }) {
  const summary = useQuery({
    queryKey: ['attendance', 'summary', year, month],
    queryFn: () => getMySummary(month, year),
  });
  const s = summary.data;
  return (
    <Card>
      {summary.isLoading ? (
        <Loading />
      ) : summary.error ? (
        <ErrorText>{errorMessage(summary.error, 'Could not load your summary.')}</ErrorText>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, columnGap: 12 }}>
          <Kpi
            label="Present (period)"
            value={String(s?.present_days ?? 0)}
            sub={`${s?.absent_days ?? 0} absent · ${s?.leave_days ?? 0} leave`}
          />
          <Kpi label="Avg. work hours" value={`${s?.avg_work_hours ?? 0} h`} sub={`${s?.half_days ?? 0} half days`} />
          <Kpi label="Overtime" value={`${s?.overtime_hours ?? 0} h`} />
          <Kpi label="Short hours" value={`${s?.short_hours ?? 0} h`} sub={`${s?.late_marks ?? 0} late marks`} />
        </View>
      )}
    </Card>
  );
}

/**
 * Day / week / month calendar of one month (`period` = "YYYY-MM"), with punch times in day and week view and the
 * register totals under the month view. GET /attendance/my-calendar and /attendance/register (view=month).
 */
export function AttendanceCalendar({ period }) {
  const c = useColors();
  const [view, setView] = useState('month');
  const [week, setWeek] = useState('1');
  const [day, setDay] = useState('01');
  // A new month starts again at day 01 (the web resets the day picker with the month).
  const [dayPeriod, setDayPeriod] = useState(period);
  if (dayPeriod !== period) {
    setDayPeriod(period);
    setDay('01');
  }
  const [year, month] = period.split('-').map(Number);

  const calendar = useQuery({
    queryKey: ['attendance', 'calendar', year, month],
    queryFn: () => getMyCalendar(month, year),
  });
  const register = useQuery({
    queryKey: ['attendance', 'register', year, month],
    queryFn: () => getMyRegister({ view: 'month', month, year }),
  });

  const allDays = useMemo(
    () => Object.entries(calendar.data?.days ?? {}).sort(([a], [b]) => a.localeCompare(b)),
    [calendar.data],
  );
  // Same slicing as the web: day = one date, week N = days (N-1)*7 … +7, month = all.
  const days =
    view === 'day'
      ? allDays.filter(([iso]) => iso === `${period}-${day}`)
      : view === 'week'
        ? allDays.slice((Number(week) - 1) * 7, (Number(week) - 1) * 7 + 7)
        : allDays;
  const registerByDate = useMemo(
    () => new Map((register.data?.days ?? []).map((d) => [d.date, d])),
    [register.data],
  );
  const tone = {
    ...STATUS_TONE[c.isDark ? 'dark' : 'light'],
    L: [c.warning, c.warningSoft, c.warning],
    H: [c.primary, c.primarySoft, c.primary],
  };

  return (
    <>
      <Segments value={view} options={VIEWS} onChange={setView} />
      {view === 'week' ? (
        <Select
          label="Week"
          value={week}
          options={['1', '2', '3', '4', '5'].map((w) => ({ value: w, label: `Week ${w}` }))}
          onChange={setWeek}
        />
      ) : null}
      {view === 'day' ? (
        <Select
          label="Day"
          value={day}
          options={allDays.map(([iso]) => ({ value: iso.slice(8), label: `${iso.slice(8)} ${weekday(iso)}` }))}
          onChange={setDay}
        />
      ) : null}

      {calendar.isLoading ? (
        <Loading />
      ) : calendar.error ? (
        <ErrorText>{errorMessage(calendar.error, 'Could not load your calendar.')}</ErrorText>
      ) : days.length === 0 ? (
        <Muted>No attendance recorded for this period.</Muted>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {days.map(([iso, raw]) => {
            // Like web My Attendance: Saturday and Sunday are always shown as Week off.
            const st = isWeekend(iso) ? 'WO' : raw;
            const [color, fill, edge] = tone[st] ?? [c.muted, c.card, c.border];
            const reg = registerByDate.get(iso);
            return (
              <View
                key={iso}
                style={{
                  width: view === 'month' ? '23%' : '100%',
                  flexGrow: view === 'month' ? 0 : 1,
                  borderWidth: 1,
                  borderColor: edge,
                  backgroundColor: fill,
                  borderStyle: st === 'MP' ? 'dashed' : 'solid',
                  borderRadius: 10,
                  padding: 8,
                  alignItems: view === 'month' ? 'center' : 'flex-start',
                  gap: 2,
                }}>
                <Muted style={{ fontSize: 11 }}>
                  {iso.slice(8)} {weekday(iso)}
                </Muted>
                <Text
                  style={{
                    color: st ? color : c.muted,
                    fontWeight: '700',
                    fontSize: view === 'month' ? 12 : 14,
                    textAlign: view === 'month' ? 'center' : 'left',
                  }}>
                  {LABEL[st] || st || '—'}
                </Text>
                {view !== 'month' && reg ? (
                  <Muted style={{ fontSize: 12 }}>
                    {reg.holiday_name ? `${reg.holiday_name} · ` : ''}
                    In {fmtTime(reg.in_time)} · Out {fmtTime(reg.out_time)}
                    {reg.hours != null ? ` · ${Number(reg.hours).toFixed(2)} h` : ''}
                  </Muted>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
      {view === 'month' && days.length ? (
        <Muted style={{ fontSize: 12 }}>Switch to Day or Week for punch times.</Muted>
      ) : null}
      {register.data?.totals && view === 'month' ? (
        <Muted style={{ fontSize: 12 }}>
          {Object.entries(register.data.totals)
            .filter(([k]) => REGISTER_LABEL[k])
            .map(([k, v]) => `${REGISTER_LABEL[k]} ${v}`)
            .join(' · ')}
        </Muted>
      ) : null}
    </>
  );
}

/**
 * My attendance history (web: MyAttendanceView — KPIs, day/week/month calendar, monthly history): month picker,
 * KPIs, calendar and the last 6 months. Used by the Attendance tab (first section) and the History screen.
 * GET /attendance/my-summary, /attendance/my-calendar, /attendance/register (view=month), /attendance/my-monthly-history.
 */
export function AttendanceHistoryBody() {
  const c = useColors();
  const [period, setPeriod] = useState(MONTHS[0].value);
  const [year, month] = period.split('-').map(Number);
  const history = useQuery({ queryKey: ['attendance', 'monthly-history', 6], queryFn: () => getMyMonthlyHistory(6) });

  return (
    <>
      <Select label="Month" value={period} options={MONTHS} onChange={setPeriod} />
      <AttendanceKpis month={month} year={year} />
      <AttendanceCalendar period={period} />

      <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>Monthly attendance history</Text>
      {history.isLoading ? (
        <Loading />
      ) : history.error ? (
        <ErrorText>{errorMessage(history.error, 'Could not load your history.')}</ErrorText>
      ) : !history.data?.length ? (
        <Muted>No history yet.</Muted>
      ) : (
        history.data.map((m) => {
          const present = Number(m.present ?? 0);
          const working = present + Number(m.absent ?? 0) + Number(m.leave ?? 0);
          const pct = working ? Math.round((present / working) * 1000) / 10 : 0;
          return (
            <Card key={m.month} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: c.text, fontWeight: '600' }}>{periodLabel(m.month)}</Text>
                <Muted>{pct} % attendance</Muted>
              </View>
              <Muted>
                Present {m.present ?? 0} · Absent {m.absent ?? 0} · Leave {m.leave ?? 0} · Overtime{' '}
                {m.overtime ?? m.overtime_hours ?? 0} h · Working days {working}
              </Muted>
            </Card>
          );
        })
      )}
    </>
  );
}
