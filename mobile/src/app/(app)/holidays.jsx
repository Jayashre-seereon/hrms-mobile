/**
 * Holiday Calendar (web /emp/holidays). GET /attendance/holiday-calendars — the backend scopes the calendars to the
 * employee's company / branch from the token. Year switcher, number tiles, the next holiday, the month calendar in
 * holiday-type colours and the year's holidays grouped by month.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { loadEmployeeHolidays } from '@/api/holidays';
import { HolidayMonth } from '@/features/dashboard/HolidayMonth';
import { DashPanel } from '@/features/self/DashboardSections';
import {
  DateChip,
  EmptyNote,
  FilterChips,
  HOLIDAY_TYPES,
  MONTHS,
  Pill,
  StatTile,
  TileGrid,
  dayDiff,
  fmtDay,
  holidayToneName,
  parseIso,
  whenText,
} from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { ErrorText, Loading } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Friday or Monday holiday → a long weekend. */
const longWeekend = (iso) => [1, 5].includes(parseIso(iso)?.getDay());

function YearSwitch({ years, year, onChange }) {
  const c = useColors();
  const i = years.indexOf(year);
  const arrow = (dir, icon, label) => {
    const target = years[i + dir];
    return (
      <Pressable
        onPress={() => target && onChange(target)}
        disabled={!target}
        hitSlop={8}
        accessibilityLabel={label}
        style={[styles.yearBtn, { opacity: target ? 1 : 0.3 }]}>
        <Ionicons name={icon} size={16} color={c.text} />
      </Pressable>
    );
  };
  return (
    <View style={[styles.yearSwitch, { backgroundColor: c.card, borderColor: c.border }]}>
      {arrow(-1, 'chevron-back', 'Previous year')}
      <Text style={{ color: c.text, fontWeight: '800', fontSize: 14, minWidth: 44, textAlign: 'center' }}>{year}</Text>
      {arrow(1, 'chevron-forward', 'Next year')}
    </View>
  );
}

function NextHoliday({ h }) {
  const c = useColors();
  if (!h) return <EmptyNote icon="sunny-outline" title="No upcoming holidays" text="Nothing left on the published calendar." />;
  const [fg, bg] = tone(c, holidayToneName(h.type));
  const d = parseIso(h.date);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={[styles.bigChip, { backgroundColor: bg }]}>
          <Text style={{ color: fg, fontSize: 26, fontWeight: '800', lineHeight: 30 }}>{d.getDate()}</Text>
          <Text style={{ color: fg, fontSize: 11, fontWeight: '700' }}>{MONTHS[d.getMonth()].slice(0, 3).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text numberOfLines={1} style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>
            {h.name}
          </Text>
          <Text style={{ color: c.muted, fontSize: 13 }}>{WEEKDAY[d.getDay()]}</Text>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Pill toneName="green" dot>
              {whenText(dayDiff(h.date))}
            </Pill>
            <Pill toneName={holidayToneName(h.type)}>{h.type || 'Holiday'}</Pill>
          </View>
        </View>
      </View>
      {longWeekend(h.date) ? (
        <View style={[styles.note, { backgroundColor: c.mutedBg }]}>
          <Ionicons name="sunny-outline" size={15} color={tone(c, 'orange')[0]} />
          <Text style={{ color: c.text, fontSize: 12.5, fontWeight: '600' }}>
            Long weekend — falls on a {WEEKDAY[d.getDay()]}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function HolidayRow({ h, last }) {
  const c = useColors();
  const diff = dayDiff(h.date);
  const passed = diff < 0;
  return (
    <View
      style={[
        styles.row,
        { opacity: passed ? 0.6 : 1, borderBottomColor: c.border, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth },
      ]}>
      <DateChip iso={h.date} toneName={holidayToneName(h.type)} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>
          {h.name}
        </Text>
        <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
          {fmtDay(h.date, { year: false }).split(',')[0]} · {h.type} · {h.paid ? 'Paid' : 'Unpaid'}
          {!passed && longWeekend(h.date) ? ' · Long weekend' : ''}
        </Text>
      </View>
      {passed ? (
        <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600' }}>Passed</Text>
      ) : (
        <Pill toneName={diff <= 7 ? 'green' : 'slate'}>{whenText(diff)}</Pill>
      )}
    </View>
  );
}

export default function HolidaysScreen() {
  const c = useColors();
  const query = useQuery({ queryKey: ['holidays', 'employee'], queryFn: () => loadEmployeeHolidays() });
  const holidays = useMemo(() => query.data ?? [], [query.data]);
  const now = new Date();
  const thisYear = now.getFullYear();
  const [year, setYear] = useState(thisYear);
  const [cursor, setCursor] = useState(new Date(thisYear, now.getMonth(), 1));
  const [filter, setFilter] = useState('upcoming');

  const years = useMemo(() => {
    const set = new Set(holidays.map((h) => Number(String(h.date).slice(0, 4))).filter(Boolean));
    set.add(thisYear);
    set.add(year);
    return [...set].sort((a, b) => a - b);
  }, [holidays, thisYear, year]);

  const ofYear = holidays.filter((h) => String(h.date).startsWith(String(year)));
  const upcoming = ofYear.filter((h) => dayDiff(h.date) >= 0);
  const next = holidays.find((h) => dayDiff(h.date) >= 0);
  const paid = ofYear.filter((h) => h.paid).length;
  const optional = ofYear.filter((h) => h.type === 'Optional').length;

  const pickYear = (y) => {
    setYear(y);
    setCursor(new Date(y, y === thisYear ? now.getMonth() : 0, 1));
  };
  const moveMonth = (d) => {
    setCursor(d);
    setYear(d.getFullYear());
  };

  const shown = ofYear.filter((h) =>
    filter === 'all' ? true : filter === 'upcoming' ? dayDiff(h.date) >= 0 : h.type === filter,
  );
  const groups = MONTHS.map((m, i) => ({ month: m, items: shown.filter((h) => parseIso(h.date)?.getMonth() === i) })).filter(
    (g) => g.items.length,
  );
  const loading = query.isLoading;

  return (
    <>
      <Header title="Holiday Calendar" />
      <Page onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ flex: 1, color: c.muted, fontSize: 13 }}>Public, state and optional holidays for your branch.</Text>
          <YearSwitch years={years} year={year} onChange={pickYear} />
        </View>

        {query.error ? <ErrorText>{errorMessage(query.error, 'Could not load holidays.')}</ErrorText> : null}

        <TileGrid>
          <StatTile icon="calendar-outline" toneName="orange" label="Holidays" value={loading ? null : ofYear.length} note={`in ${year}`} />
          <StatTile
            icon="time-outline"
            toneName="green"
            label="Upcoming"
            value={loading ? null : upcoming.length}
            note={upcoming[0] ? `Next: ${upcoming[0].name}` : 'None left this year'}
          />
          <StatTile icon="wallet-outline" toneName="teal" label="Paid" value={loading ? null : paid} note={`${ofYear.length - paid} unpaid`} />
          <StatTile icon="sparkles-outline" toneName="violet" label="Optional" value={loading ? null : optional} note="Restricted holidays" />
        </TileGrid>

        <DashPanel title="Next holiday">{loading ? <Loading /> : <NextHoliday h={next} />}</DashPanel>

        <DashPanel title="Calendar" subtitle="Holidays by month">
          {loading ? <Loading /> : <HolidayMonth holidays={holidays} cursor={cursor} onCursor={moveMonth} showList={false} />}
        </DashPanel>

        <DashPanel title={`Holidays in ${year}`} subtitle="Grouped by month">
          <FilterChips
            value={filter}
            onChange={setFilter}
            options={[
              { key: 'upcoming', label: 'Upcoming', count: upcoming.length },
              { key: 'all', label: 'All', count: ofYear.length },
              ...HOLIDAY_TYPES.map((t) => ({ key: t.key, label: t.key, count: ofYear.filter((h) => h.type === t.key).length })),
            ]}
          />
          {loading ? (
            <Loading />
          ) : groups.length === 0 ? (
            <EmptyNote
              icon="calendar-outline"
              title="No holidays to show"
              text={holidays.length ? 'Try another filter or year.' : 'No holiday calendar has been published for your branch yet.'}
            />
          ) : (
            groups.map((g) => (
              <View key={g.month}>
                <View style={styles.groupHead}>
                  <Text style={{ color: c.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>
                    {g.month.toUpperCase()}
                  </Text>
                  <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />
                  <Text style={{ color: c.muted, fontSize: 11, fontWeight: '700' }}>{g.items.length}</Text>
                </View>
                {g.items.map((h, i) => (
                  <HolidayRow key={h.id} h={h} last={i === g.items.length - 1} />
                ))}
              </View>
            ))
          )}
        </DashPanel>
      </Page>
    </>
  );
}

const styles = StyleSheet.create({
  yearSwitch: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 3 },
  yearBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  bigChip: { width: 70, height: 70, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
});
