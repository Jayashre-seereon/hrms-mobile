/** Parts of the web "Mark attendance" card: shift, open-punch time, night shift, missed punches and month totals. */
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { getMySummary } from '@/api/attendance';
import { useColors } from '@/ui/theme';
import { LinkText } from './parts';

const hhmm = (t) => (t ? String(t).slice(0, 5) : '');

/** Time since the open punch (`active_punch` of GET /attendance/today; it may be from an earlier date). */
function elapsedSince(active) {
  const start = Date.parse(active?.punch_in ?? '');
  const now = Date.now();
  if (!Number.isFinite(start) || now < start) return '';
  const mins = Math.floor((now - start) / 60000);
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
}

/** Tinted, bordered notice strip (web: locked / warning / missed-punch banners). `tone`: 'danger' | 'warning'. */
export function Notice({ tone = 'warning', text, children }) {
  const c = useColors();
  const danger = tone === 'danger';
  return (
    <View
      style={{
        alignSelf: 'stretch',
        borderWidth: 1,
        borderColor: danger ? c.danger : c.warning,
        backgroundColor: danger ? c.dangerSoft : c.warningSoft,
        borderRadius: 10,
        padding: 10,
        gap: 4,
      }}>
      {text ? <Text style={{ color: danger ? c.danger : c.text, fontSize: 12.5 }}>{text}</Text> : null}
      {children}
    </View>
  );
}

function InfoItem({ label, value }) {
  const c = useColors();
  return (
    <View style={{ gap: 1 }}>
      <Text style={{ color: c.muted, fontSize: 11 }}>{label}</Text>
      <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

/** `today` = GET /attendance/today. Shift strip (with punch-in time and time worked) and the notices under it. */
export function ShiftNotes({ today }) {
  const c = useColors();
  const router = useRouter();
  if (!today) return null;
  const { shift } = today;
  // active_punch has the punch-in instant only; its row in today_punches has the date and in time
  const active = today.today_punches?.find((p) => p.id === today.active_punch?.id);
  const elapsed = today.is_punched_in ? elapsedSince(today.active_punch) : '';
  const night = today.is_punched_in && active?.date && today.date && active.date !== today.date;
  const missed = today.missed_punch_outs?.length ?? 0;
  return (
    <View style={{ gap: 8, alignSelf: 'stretch' }}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: 20,
          rowGap: 8,
          backgroundColor: c.mutedBg,
          borderRadius: 10,
          paddingVertical: 10,
          paddingHorizontal: 12,
        }}>
        <InfoItem
          label="Shift"
          value={shift ? `${shift.name} · ${hhmm(shift.start)}–${hhmm(shift.end)}` : 'Not assigned'}
        />
        {today.is_punched_in ? <InfoItem label="Punched in" value={hhmm(active?.in_time) || '—'} /> : null}
        {elapsed ? <InfoItem label="Time since punch-in" value={elapsed} /> : null}
      </View>
      {today.locked ? <Notice tone="danger" text="Attendance for this month is locked." /> : null}
      {night ? <Notice text={`Open punch from ${active.date} (night shift) — punch out to close it.`} /> : null}
      {missed ? (
        <Notice text="You forgot to punch out. These days are not counted until regularised.">
          <LinkText
            label={`Request regularisation (${missed})`}
            onPress={() => router.push('/attendance/regularisation')}
          />
        </Notice>
      ) : null}
    </View>
  );
}

/** Days marked, hours worked, overtime, short hours and missed punches of one month, as tiles. */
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
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map(([label, value]) => (
        <View
          key={label}
          style={{
            flexBasis: '30%',
            flexGrow: 1,
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.card,
            borderRadius: 12,
            paddingVertical: 10,
            paddingHorizontal: 12,
            gap: 2,
          }}>
          <Text style={{ color: c.muted, fontSize: 11 }} numberOfLines={1}>
            {label}
          </Text>
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{value}</Text>
        </View>
      ))}
    </View>
  );
}
