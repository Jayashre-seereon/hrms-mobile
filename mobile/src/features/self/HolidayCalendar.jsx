/** Month / Week / Year holiday calendar (web organization/components/HolidayCalendar). */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Muted } from '@/ui/components';
import { Badge, Segments, toISODate } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const VIEWS = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'year', label: 'Year' },
];

const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const startOfWeek = (d) => addDays(d, -((d.getDay() + 6) % 7));

/** National = green, regional / state = orange, optional / restricted = red (web typeTone). */
const useTypeColors = () => {
  const c = useColors();
  return (type) => {
    const t = String(type ?? '').toLowerCase();
    if (/national|public/.test(t)) return [c.primary, c.primarySoft];
    if (/regional|state/.test(t)) return [c.orange, c.orangeSoft];
    if (/optional|restricted/.test(t)) return [c.danger, c.dangerSoft];
    return [c.muted, c.mutedBg];
  };
};

export function HolidayCalendar({ holidays }) {
  const c = useColors();
  const colors = useTypeColors();
  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(() => new Date());
  const byDate = useMemo(() => {
    const map = new Map();
    holidays.forEach((h) => map.set(h.date, [...(map.get(h.date) ?? []), h]));
    return map;
  }, [holidays]);

  const shift = (dir) => {
    const d = new Date(cursor);
    if (view === 'month') d.setMonth(d.getMonth() + dir, 1);
    else if (view === 'week') d.setDate(d.getDate() + dir * 7);
    else d.setFullYear(d.getFullYear() + dir);
    setCursor(d);
  };
  const label =
    view === 'year'
      ? String(cursor.getFullYear())
      : view === 'month'
        ? `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`
        : `Week of ${toISODate(startOfWeek(cursor))}`;
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const grid = Array.from({ length: 42 }, (_, i) => addDays(startOfWeek(first), i));
  const week = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(cursor), i));
  const inView = (view === 'week' ? week : grid.filter((d) => d.getMonth() === cursor.getMonth())).flatMap(
    (d) => byDate.get(toISODate(d)) ?? [],
  );

  const arrow = (dir, icon, name) => (
    <Pressable onPress={() => shift(dir)} hitSlop={10} accessibilityLabel={name}>
      <Ionicons name={icon} size={22} color={c.primary} />
    </Pressable>
  );
  const cell = (d, muted) => {
    const items = byDate.get(toISODate(d)) ?? [];
    const [fg, bg] = items.length ? colors(items[0].type) : [c.border, 'transparent'];
    return (
      <View
        key={toISODate(d)}
        accessible
        accessibilityLabel={`${toISODate(d)} ${items.map((h) => h.name).join(', ')}`}
        style={{ width: `${100 / 7}%`, padding: 2, opacity: muted ? 0.35 : 1 }}>
        <View
          style={{
            height: 40,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: fg,
            backgroundColor: bg,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ color: c.text, fontSize: 13, fontWeight: items.length ? '800' : '400' }}>{d.getDate()}</Text>
        </View>
      </View>
    );
  };

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {arrow(-1, 'chevron-back', 'Previous')}
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>{label}</Text>
        {arrow(1, 'chevron-forward', 'Next')}
      </View>
      <Segments value={view} options={VIEWS} onChange={setView} />
      {view !== 'year' ? (
        <>
          <View style={{ flexDirection: 'row' }}>
            {DOW.map((d) => (
              <Text key={d} style={{ width: `${100 / 7}%`, textAlign: 'center', color: c.muted, fontSize: 11 }}>
                {d}
              </Text>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {view === 'month'
              ? grid.map((d) => cell(d, d.getMonth() !== cursor.getMonth()))
              : week.map((d) => cell(d, false))}
          </View>
          {inView.map((h) => (
            <View key={`${h.id}-${h.date}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors(h.type)[0] }} />
              <Text style={{ color: c.text, fontSize: 13, flex: 1 }}>
                {Number(h.date.slice(8))} · {h.name}
              </Text>
              <Muted style={{ fontSize: 12 }}>{h.type}</Muted>
            </View>
          ))}
          {!inView.length ? <Muted style={{ fontSize: 12 }}>No holidays</Muted> : null}
        </>
      ) : (
        MONTHS.map((m, i) => {
          const items = holidays.filter((h) => h.date.startsWith(`${cursor.getFullYear()}-${String(i + 1).padStart(2, '0')}`));
          return (
            <Pressable
              key={m}
              onPress={() => {
                setCursor(new Date(cursor.getFullYear(), i, 1));
                setView('month');
              }}
              style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 10, gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: c.text, fontWeight: '700' }}>{m}</Text>
                <Badge label={String(items.length)} tone="muted" />
              </View>
              {items.length === 0 ? <Muted style={{ fontSize: 12 }}>No holidays</Muted> : null}
              {items.map((h) => (
                <Muted key={`${h.id}-${h.date}`} style={{ fontSize: 12 }}>
                  {Number(h.date.slice(8))} · {h.name}
                </Muted>
              ))}
            </Pressable>
          );
        })
      )}
    </Card>
  );
}
