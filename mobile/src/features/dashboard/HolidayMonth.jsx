/**
 * Dashboard holiday calendar: a tinted month header, holiday dates filled orange, today ringed in the brand colour,
 * Sat / Sun dimmed (week off), a small legend, and that month's holidays listed under the grid with a "In N days" pill.
 * Holidays come from GET /attendance/holiday-calendars.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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

export function HolidayMonth({ holidays }) {
  const c = useColors();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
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
            return (
              <View
                key={iso}
                style={styles.cell}
                accessible
                accessibilityLabel={`${day}${hol ? `, ${hol.map((h) => h.name).join(', ')}` : ''}${today ? ', today' : ''}`}>
                <View
                  style={[
                    styles.day,
                    hol && { backgroundColor: mark },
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
              </View>
            );
          })}
        </View>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: mark }]} />
            <Text style={{ color: c.muted, fontSize: 11.5 }}>Holiday</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { borderWidth: 1.5, borderColor: c.primary, backgroundColor: c.primarySoft }]} />
            <Text style={{ color: c.muted, fontSize: 11.5 }}>Today</Text>
          </View>
        </View>
      </View>

      <View style={[styles.list, { borderTopColor: c.border }]}>
        {inMonth.length ? (
          inMonth.map((h) => {
            const d = new Date(`${h.date}T00:00:00`);
            const when = daysAway(h.date);
            return (
              <View key={`${h.id}-${h.date}`} style={styles.item}>
                <View style={[styles.dateChip, { backgroundColor: markSoft }]}>
                  <Text style={{ color: mark, fontSize: 15, fontWeight: '800' }}>{d.getDate()}</Text>
                  <Text style={{ color: mark, fontSize: 9, fontWeight: '700' }}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, padding: 6 },
  arrow: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 16, paddingTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  when: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  dow: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11.5, fontWeight: '700', paddingBottom: 6 },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  list: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateChip: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
