/** Parts of the web "Mark attendance" card: shift, open-punch time, night shift, missed punches and month totals. */
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { getMySummary } from '@/api/attendance';
import { Card, Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { LinkText } from './parts';

const hhmm = (t) => (t ? String(t).slice(0, 5) : '');

/** Time since the open punch. Server times are IST; the punch may belong to an earlier date (night shift). */
function elapsedSince(active) {
  if (!active?.date || !active?.in_time) return '';
  const start = Date.parse(`${active.date}T${String(active.in_time).slice(0, 8)}+05:30`);
  const now = Date.now();
  if (!Number.isFinite(start) || now < start) return '';
  const mins = Math.floor((now - start) / 60000);
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
}

/** `today` = GET /attendance/today. */
export function ShiftNotes({ today }) {
  const c = useColors();
  const router = useRouter();
  if (!today) return null;
  const { shift, active_punch: active } = today;
  const elapsed = today.is_punched_in ? elapsedSince(active) : '';
  const night = today.is_punched_in && active?.date && today.date && active.date !== today.date;
  const missed = today.missed_punch_outs?.length ?? 0;
  return (
    <View style={{ gap: 4, alignSelf: 'stretch' }}>
      <Muted style={{ fontSize: 12.5 }}>
        Shift: {shift ? `${shift.name} · ${hhmm(shift.start)}–${hhmm(shift.end)}` : 'Not assigned'}
        {elapsed ? ` · ${elapsed} since punch-in` : ''}
      </Muted>
      {night ? (
        <Text style={{ color: c.warning, fontSize: 12.5 }}>
          Open punch from {active.date} (night shift) — punch out to close it.
        </Text>
      ) : null}
      {today.locked ? (
        <Text style={{ color: c.danger, fontSize: 12.5 }}>Attendance for this month is locked.</Text>
      ) : null}
      {missed ? (
        <>
          <Text style={{ color: c.warning, fontSize: 12.5 }}>
            You forgot to punch out. These days are not counted until regularised.
          </Text>
          <LinkText
            label={`Request regularisation (${missed})`}
            onPress={() => router.push('/attendance/regularisation')}
          />
        </>
      ) : null}
    </View>
  );
}

/** Days marked, hours worked, overtime, short hours and missed punches of one month. */
export function PunchTotals({ month, year }) {
  const c = useColors();
  const q = useQuery({
    queryKey: ['attendance', 'summary', year, month],
    queryFn: () => getMySummary(month, year),
  });
  if (!q.data) return null;
  const s = q.data;
  const hours = (v) => `${Number(v ?? 0).toFixed(1)} h`;
  const items = [
    ['Days marked', String(s.present_days ?? 0)],
    ['Hours worked', hours(s.total_work_hours)],
    ['Overtime', hours(s.overtime_hours)],
    ['Short hours', hours(s.short_hours)],
    ['Missed punches', String(s.missed_punches ?? 0)],
  ];
  return (
    <Card style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
      {items.map(([label, value]) => (
        <View key={label} style={{ width: '33%', gap: 2 }}>
          <Muted style={{ fontSize: 11 }}>{label}</Muted>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>{value}</Text>
        </View>
      ))}
    </Card>
  );
}
