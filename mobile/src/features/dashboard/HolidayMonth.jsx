/**
 * Holiday month calendar (dashboard and Holidays screen): a tinted month header, holiday dates filled in their type
 * colour (Public orange, State blue, Optional violet — as on the web), today ringed in the brand colour, Sat / Sun
 * dimmed (week off), a legend, and that month's holidays listed under the grid with a "In N days" pill.
 * Holidays come from GET /attendance/holiday-calendars. Tapping a holiday date shows which holiday it is (name, day,
 * type, paid, how far away) under the grid; tapping it again hides it. `cursor` + `onCursor` (first of a month) make
 * the month controlled; `showList={false}` leaves the list out.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HOLIDAY_TYPES, holidayToneName } from '@/features/self/leaveKit';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "Today", "Tomorrow", "In 10 days", "Passed". */
function daysAway(isoDate) {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const now = new Date();
  const diff = Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
  return diff < 0 ? 'Passed' : diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : `In ${diff} days`;
}

export function HolidayMonth({ holidays, cursor: shown, onCursor, showList = true }) {
  const c = useColors();
  const [own, setOwn] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const cursor = shown ?? own;
  const setCursor = onCursor ?? setOwn;
  const typeTone = (type) => tone(c, holidayToneName(type));
  const byDate = useMemo(() => {
    const map = new Map();
    holidays.forEach((h) => map.set(h.date, [...(map.get(h.date) ?? []), h]));
    return map;
  }, [holidays]);
  const [mark, markSoft] = tone(c, 'orange');
  const todayIso = isoOf(new Date());

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const prefix = `${year}-${pad(month + 1)}`;
  const inMonth = holidays.filter((h) => h.date.startsWith(prefix));
  const shift = (dir) => setCursor(new Date(year, month + dir, 1));
  // The tapped holiday date; forgotten once another month is shown.
  const [picked, setPicked] = useState(null);
  const selected = picked && picked.startsWith(prefix) ? picked : null;
  const selectedHolidays = selected ? (byDate.get(selected) ?? []) : [];

  return (
    <View style={{ gap: 12 }}>
      <View style={[styles.head, { backgroundColor: markSoft }]}>
        <Pressable
          onPress={() => shift(-1)}
          hitSlop={10}
          accessibilityLabel="Previous month"
          style={[styles.arrow, { backgroundColor: c.card }]}>
          <Ionicons name="chevron-back" size={16} color={mark} />
        </Pressable>
        <Text style={{ flex: 1, textAlign: 'center', color: mark, fontSize: 14.5, fontWeight: '800' }}>
          {cursor.toLocaleDateString([], { month: 'long' })} {year}
        </Text>
        <Pressable
          onPress={() => shift(1)}
          hitSlop={10}
          accessibilityLabel="Next month"
          style={[styles.arrow, { backgroundColor: c.card }]}>
          <Ionicons name="chevron-forward" size={16} color={mark} />
        </Pressable>
      </View>

      <View>
        <View style={styles.row}>
          {DOW.map((d, i) => (
            <Text key={`${d}${i}`} style={[styles.dow, { color: i > 4 ? mark : c.muted }]}>
              {d}
            </Text>
          ))}
        </View>
        <View style={styles.row}>
          {cells.map((day, i) => {
            if (!day) return <View key={`blank-${i}`} style={styles.cell} />;
            const iso = `${prefix}-${pad(day)}`;
            const hol = byDate.get(iso);
            const today = iso === todayIso;
            const weekend = i % 7 > 4;
            const on = iso === selected;
            const label = `${day}${hol ? `, ${hol.map((h) => h.name).join(', ')}` : ''}${today ? ', today' : ''}`;
            const face = (
              <View
                style={[
                  styles.day,
                  hol && { backgroundColor: typeTone(hol[0].type)[0] },
                  today && !hol && { borderWidth: 1.5, borderColor: c.primary, backgroundColor: c.primarySoft },
                ]}>
                <Text
                  style={{
                    color: hol ? (c.isDark ? '#1C1007' : '#FFFFFF') : today ? c.primary : weekend ? c.muted : c.text,
                    fontSize: 13,
                    fontWeight: hol || today ? '800' : '500',
                  }}>
                  {day}
                </Text>
              </View>
            );
            return (
              <View key={iso} style={styles.cell}>
                {hol ? (
                  // A holiday date can be tapped to see which holiday it is.
                  <Pressable
                    onPress={() => setPicked(on ? null : iso)}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={label}
                    accessibilityHint="Shows the holiday"
                    style={({ pressed }) => [
                      styles.ring,
                      { borderColor: on ? typeTone(hol[0].type)[0] : 'transparent', opacity: pressed ? 0.75 : 1 },
                    ]}>
                    {face}
                  </Pressable>
                ) : (
                  <View style={styles.ring} accessible accessibilityLabel={label}>
                    {face}
                  </View>
                )}
              </View>
            );
          })}
        </View>
        <View style={styles.legend}>
          {HOLIDAY_TYPES.map((t) => (
            <View key={t.key} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: tone(c, t.tone)[0] }]} />
              <Text style={{ color: c.muted, fontSize: 11.5 }}>{t.key}</Text>
            </View>
          ))}
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { borderWidth: 1.5, borderColor: c.primary, backgroundColor: c.primarySoft }]} />
            <Text style={{ color: c.muted, fontSize: 11.5 }}>Today</Text>
          </View>
        </View>
      </View>

      {selectedHolidays.length ? (
        selectedHolidays.map((h) => {
          const [ink, soft] = typeTone(h.type);
          const d = new Date(`${h.date}T00:00:00`);
          const when = daysAway(h.date);
          return (
            <View key={`pick-${h.id}`} style={[styles.picked, { backgroundColor: soft }]}>
              <View style={[styles.pickedDate, { backgroundColor: c.card }]}>
                <Text style={{ color: ink, fontSize: 18, fontWeight: '800', lineHeight: 21 }}>{d.getDate()}</Text>
                <Text style={{ color: ink, fontSize: 9.5, fontWeight: '700' }}>
                  {d.toLocaleDateString([], { month: 'short' }).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={{ color: c.text, fontSize: 15, fontWeight: '800' }}>{h.name}</Text>
                <Text style={{ color: c.text, fontSize: 12.5 }}>
                  {d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </Text>
                <Text style={{ color: ink, fontSize: 12, fontWeight: '700' }}>
                  {[h.type ? `${h.type} holiday` : 'Holiday', h.paid ? 'Paid' : 'Unpaid', when].join(' · ')}
                </Text>
                {h.description ? (
                  <Text numberOfLines={2} style={{ color: c.muted, fontSize: 12 }}>
                    {h.description}
                  </Text>
                ) : null}
              </View>
              <Pressable onPress={() => setPicked(null)} hitSlop={10} accessibilityLabel="Close">
                <Ionicons name="close" size={18} color={c.muted} />
              </Pressable>
            </View>
          );
        })
      ) : inMonth.length && !showList ? (
        <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>Tap a coloured date to see the holiday.</Text>
      ) : null}

      {showList ? (
      <View style={[styles.list, { borderTopColor: c.border }]}>
        {inMonth.length ? (
          inMonth.map((h) => {
            const d = new Date(`${h.date}T00:00:00`);
            const when = daysAway(h.date);
            const [ink, soft] = typeTone(h.type);
            return (
              <View key={`${h.id}-${h.date}`} style={styles.item}>
                <View style={[styles.dateChip, { backgroundColor: soft }]}>
                  <Text style={{ color: ink, fontSize: 15, fontWeight: '800' }}>{d.getDate()}</Text>
                  <Text style={{ color: ink, fontSize: 9, fontWeight: '700' }}>
                    {d.toLocaleDateString([], { weekday: 'short' }).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ color: c.text, fontSize: 13.5, fontWeight: '600' }}>
                    {h.name}
                  </Text>
                  <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
                    {[h.type, h.paid ? 'Paid' : 'Unpaid'].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                {when === 'Passed' ? (
                  <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600' }}>{when}</Text>
                ) : (
                  <View style={[styles.when, { backgroundColor: markSoft }]}>
                    <Text style={{ color: mark, fontSize: 11.5, fontWeight: '700' }}>{when}</Text>
                  </View>
                )}
              </View>
            );
          })
        ) : (
          <Text style={{ color: c.muted, fontSize: 13 }}>No holidays this month.</Text>
        )}
      </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, padding: 6 },
  arrow: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 4, paddingTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  when: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  dow: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11.5, fontWeight: '700', paddingBottom: 6 },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 1 },
  ring: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  day: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  picked: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 14, padding: 12 },
  pickedDate: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  list: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateChip: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
