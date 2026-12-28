import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  deleteTodayPunch,
  getDevices,
  getMyPunches,
  getMySummary,
  getTodayStatus,
  punchIn,
  punchOut,
} from '@/api/attendance';
import { Notice, PunchTotals, ShiftNotes } from '@/features/self/AttendanceExtras';
import { AttendanceCalendar, AttendanceKpis } from '@/features/self/AttendanceHistoryBody';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { fmtTime } from '@/ui/format';
import { isNoEmployeeProfile, NoEmployeeProfile } from '@/ui/NoEmployeeProfile';
import { Badge, Segments, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { ExportBar } from '@/ui/ExportBar';
import { displayName, profileOf, useSession } from '@/store/session';
import {
  PunchNotice,
  RegularisationLink,
  usePunchGate,
  useRegularisationRequest,
} from '@/features/self/OfficeGeofence';

const pad2 = (n) => String(n).padStart(2, '0');
const periodOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
  return { value: periodOf(d), label: d.toLocaleDateString([], { month: 'long', year: 'numeric' }) };
});
const SOURCES = [
  { value: 'Manual', label: 'Manual' },
  { value: 'Biometric', label: 'Biometric device' },
];
// Web MarkAttendanceCard: "Self-marked · Web portal".
const MANUAL_LOCATION = 'Self-marked · Mobile app';
const PUNCHED_IN_DOT = '#16A34A';
const verdictTone = (v) =>
  v === 'Overtime' ? 'success' : v === 'Short' || v === 'Missed punch-out' ? 'danger' : v ? 'muted' : undefined;

/** Day number and short weekday of a "YYYY-MM-DD" date. */
function dayParts(iso) {
  const [y, m, d] = String(iso ?? '').split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return { day: d || '—', weekday: Number.isFinite(dt.getTime()) ? dt.toLocaleDateString([], { weekday: 'short' }) : '' };
}

/** Current time, refreshed every 30 s (clock and time since punch-in). */
function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** The web "My marked attendance" export: same columns and month totals. */
async function punchExport(punches, month, year, me, summary) {
  const s = summary ?? (await getMySummary(month, year).catch(() => null)) ?? {};
  const code = profileOf(me).employee_code ?? 'my';
  const hours = (v) => `${Number(v ?? 0)} h`;
  return {
    name: `${code}-marked-attendance-${year}-${pad2(month)}`,
    title: 'Self-marked Attendance Log',
    subtitle: `${displayName(me)} · ${code} · ${year}-${pad2(month)}`,
    summary: [
      { label: 'Days marked', value: String(s.present_days ?? punches.length) },
      { label: 'Hours worked', value: hours(s.total_work_hours) },
      { label: 'Overtime', value: hours(s.overtime_hours) },
      { label: 'Short hours', value: hours(s.short_hours) },
    ],
    columns: ['Date', 'In', 'Out', 'Hours', 'Source', 'Location', 'Verdict', 'Shift Timing', 'Note'],
    rows: punches.map((p) => [
      p.date,
      fmtTime(p.in_time),
      p.out_time ? `${fmtTime(p.out_time)}${p.out_date && p.out_date !== p.date ? ` (${p.out_date})` : ''}` : '—',
      p.hours != null ? Number(p.hours).toFixed(2) : '—',
      p.source || 'Manual',
      p.location_name || '—',
      p.verdict || '—',
      p.shift_timing || '—',
      p.note || '—',
    ]),
  };
}

/** One punch of the month log: date block, in → out, hours, source, verdict and (today only) remove. */
function PunchRow({ p, last, canRemove, onRemove }) {
  const c = useColors();
  const { day, weekday } = dayParts(p.date);
  const outLabel = p.out_time
    ? `${fmtTime(p.out_time)}${p.out_date && p.out_date !== p.date ? ` (${p.out_date})` : ''}`
    : '—';
  const extras = [
    p.source || 'Manual',
    p.location_name || 'Self-marked',
    p.shift_timing,
    p.late_mins > 0 ? `${p.late_mins}m late` : null,
    p.early_out_mins > 0 ? `${p.early_out_mins}m early` : null,
  ].filter(Boolean);
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.border,
      }}>
      <View
        style={{
          width: 46,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: 6,
          borderRadius: 10,
          backgroundColor: c.mutedBg,
          alignSelf: 'flex-start',
        }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>{day}</Text>
        <Text style={{ color: c.muted, fontSize: 11 }}>{weekday}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 }}>
          <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>
            {fmtTime(p.in_time)} → {outLabel}
          </Text>
          {p.hours != null ? <Muted style={{ fontSize: 13 }}>{Number(p.hours).toFixed(2)} h</Muted> : null}
        </View>
        <Muted style={{ fontSize: 12 }}>{extras.join(' · ')}</Muted>
        {p.note ? <Muted style={{ fontSize: 12 }}>Note: {p.note}</Muted> : null}
        {p.verdict || p.regularised ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
            <Badge label={p.verdict} tone={verdictTone(p.verdict)} />
            {p.regularised ? <Badge label="Regularised" tone="muted" /> : null}
          </View>
        ) : null}
      </View>
      {canRemove ? (
        <Pressable
          onPress={onRemove}
          hitSlop={10}
          accessibilityLabel="Remove today's punch"
          style={{ alignSelf: 'center', padding: 4 }}>
          <Ionicons name="trash-outline" size={20} color={c.danger} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Mark attendance + My marked attendance (web: MyAttendanceView → MarkAttendanceCard): punch with source Manual /
 * Biometric device (GET /attendance/devices), month punch log (GET /attendance/my-punches) and "remove today's punch"
 * (DELETE /attendance/punches/{id}) — offered, like the web, only for today's punch in an unlocked month.
 * Body only (no Page/Header) so it can live in the Attendance tab and in the My punches screen.
 * Layout: month + export on top, today's punch card, the month KPIs and calendar, then the totals and punch log.
 * Office geofence (GET /attendance/today → geofence): with a company location the punch buttons show only within
 * its radius (100 m) and each punch carries the GPS position; the server checks it again.
 */
export function MarkAttendanceBody() {
  const c = useColors();
  const qc = useQueryClient();
  const me = useSession((s) => s.me);
  const now = useNow();
  const [period, setPeriod] = useState(MONTHS[0].value);
  const [source, setSource] = useState('Manual');
  const [device, setDevice] = useState('');
  const [note, setNote] = useState('');
  // Server `warning` of the last punch-in (web MarkAttendanceCard shows it until the punch-out).
  const [warning, setWarning] = useState('');
  const [year, month] = period.split('-').map(Number);
  const monthLabel = MONTHS.find((m) => m.value === period)?.label ?? period;

  const today = useQuery({ queryKey: ['attendance', 'today'], queryFn: getTodayStatus });
  const punches = useQuery({
    queryKey: ['attendance', 'punches', year, month],
    queryFn: () => getMyPunches({ month, year }),
  });
  const summary = useQuery({
    queryKey: ['attendance', 'summary', year, month],
    queryFn: () => getMySummary(month, year),
  });
  const devices = useQuery({
    queryKey: ['attendance', 'devices'],
    queryFn: getDevices,
    enabled: source === 'Biometric',
  });

  const refreshAll = () => qc.invalidateQueries({ queryKey: ['attendance'] });
  const onError = (fallback) => (err) =>
    Alert.alert('Attendance', err?.response?.status === 423 ? 'Attendance for this month is locked.' : errorMessage(err, fallback));

  const t = today.data;
  const punchedIn = Boolean(t?.is_punched_in);
  // the open punch's row: active_punch itself has no in_time or location_name
  const active = t?.today_punches?.find((p) => p.id === t.active_punch?.id);
  const locked = Boolean(t?.locked);
  const deviceList = devices.data ?? [];
  // Web MarkAttendanceCard disables INACTIVE devices in the picker: they are listed apart and cannot be chosen.
  const activeDevices = deviceList.filter((d) => d.status !== 'INACTIVE');
  const inactiveDevices = deviceList.filter((d) => d.status === 'INACTIVE');
  const deviceId = activeDevices.some((d) => d.id === device) ? device : activeDevices[0]?.id || '';
  const dev = deviceList.find((d) => d.id === deviceId);
  const location = punchedIn
    ? active?.location_name || 'Self-marked'
    : source === 'Manual'
      ? MANUAL_LOCATION
      : (dev?.location ?? 'Biometric device');
  const list = punches.data ?? [];

  // the office geofence is checked when Punch in / Punch out is tapped (the phone's position is read then)
  const gate = usePunchGate(t?.geofence);
  const requestRegularisation = useRegularisationRequest(t);

  const doPunchIn = useMutation({
    mutationFn: (fields) =>
      punchIn({
        source: source === 'Biometric' ? 'BIOMETRIC' : 'MANUAL',
        device_id: source === 'Biometric' ? deviceId : null,
        location_name: location,
        note: note.trim() || undefined,
        ...fields,
      }),
    onSuccess: (rec) => {
      setNote('');
      setWarning(rec?.warning || '');
      const at = String(rec?.in_time ?? '').slice(0, 5) || 'now';
      Alert.alert('Attendance', `Punched in at ${at} · ${rec?.source || source}`);
      refreshAll();
    },
    onError: onError('Failed to punch in'),
  });
  const doPunchOut = useMutation({
    mutationFn: (fields) => punchOut({ note: note.trim() || undefined, ...fields }),
    onSuccess: (rec) => {
      setNote('');
      setWarning('');
      const at = String(rec?.out_time ?? '').slice(0, 5) || 'now';
      const hours = rec?.hours != null ? ` · ${Number(rec.hours).toFixed(2)} h` : '';
      Alert.alert('Attendance', `Punched out at ${at}${hours}${rec?.verdict ? ` · ${rec.verdict}` : ''}`);
      refreshAll();
    },
    onError: onError('Failed to punch out'),
  });
  const remove = useMutation({
    mutationFn: (id) => deleteTodayPunch(id),
    onSuccess: () => {
      Alert.alert('Attendance', 'Punch removed successfully.');
      refreshAll();
    },
    onError: onError('Failed to remove punch'),
  });

  const confirmRemove = (p) =>
    Alert.alert('Remove today’s punch?', `In ${fmtTime(p.in_time)}${p.out_time ? ` · Out ${fmtTime(p.out_time)}` : ''}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove.mutate(p.id) },
    ]);

  const onPunchIn = async () => {
    if (source === 'Biometric' && !deviceId) return Alert.alert('Attendance', 'Choose a biometric device.');
    const fields = await gate.check();
    if (fields) doPunchIn.mutate(fields);
  };
  const onPunchOut = async () => {
    const fields = await gate.check();
    if (fields) doPunchOut.mutate(fields);
  };

  return (
    <>
      {/* Month and export on top: they apply to the totals and the punch log below. */}
      <View style={{ gap: 10 }}>
        <Select label="Month" value={period} options={MONTHS} onChange={setPeriod} />
        <ExportBar
          disabled={!list.length}
          getData={() => punchExport(list, month, year, me, summary.data)}
        />
      </View>

      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: c.mutedBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="finger-print-outline" size={22} color={c.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Mark attendance</Text>
            <Muted style={{ fontSize: 12.5 }}>
              {now.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
            </Muted>
          </View>
          <Text style={{ color: c.text, fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>

        {today.isLoading ? (
          <Loading />
        ) : isNoEmployeeProfile(today.error) ? (
          <NoEmployeeProfile />
        ) : today.error ? (
          <ErrorText>{errorMessage(today.error, 'Could not load today’s status.')}</ErrorText>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: punchedIn ? PUNCHED_IN_DOT : c.muted,
                }}
              />
              <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>
                {punchedIn ? `Punched in at ${fmtTime(active?.in_time)}` : 'Not punched in'}
              </Text>
            </View>

            <ShiftNotes today={t} />
            {warning ? <Notice text={warning} /> : null}

            {!punchedIn ? (
              <View style={{ gap: 8 }}>
                <Muted style={{ fontSize: 12 }}>Marking mode</Muted>
                <Segments value={source} options={SOURCES} onChange={setSource} />
                {source === 'Biometric' ? (
                  devices.isLoading ? (
                    <Loading />
                  ) : devices.error ? (
                    <ErrorText>{errorMessage(devices.error, 'Could not load biometric devices.')}</ErrorText>
                  ) : (
                    <>
                      <Select
                        label="Device / location"
                        value={deviceId}
                        placeholder={activeDevices.length ? 'Choose a device' : 'No devices available'}
                        options={activeDevices.map((d) => ({
                          value: d.id,
                          label: `${d.name}${d.location ? ` · ${d.location}` : ''}`,
                        }))}
                        onChange={setDevice}
                      />
                      {inactiveDevices.length ? (
                        <Muted style={{ fontSize: 12 }}>
                          Inactive (cannot be used): {inactiveDevices.map((d) => d.name).join(', ')}
                        </Muted>
                      ) : null}
                    </>
                  )
                ) : null}
              </View>
            ) : null}

            <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Client visit, WFH…" />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="location-outline" size={15} color={c.muted} />
              <Muted style={{ fontSize: 12.5, flex: 1 }}>{location}</Muted>
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button
                  title="Punch in"
                  icon="log-in-outline"
                  variant={punchedIn ? 'outline' : 'primary'}
                  onPress={() => void onPunchIn()}
                  loading={doPunchIn.isPending || (gate.checking && !punchedIn)}
                  disabled={punchedIn || locked || doPunchOut.isPending}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title="Punch out"
                  icon="log-out-outline"
                  variant={punchedIn ? 'primary' : 'outline'}
                  onPress={() => void onPunchOut()}
                  loading={doPunchOut.isPending || (gate.checking && punchedIn)}
                  disabled={!punchedIn || locked || doPunchIn.isPending}
                />
              </View>
            </View>
            {gate.checking ? (
              <Muted style={{ fontSize: 12, textAlign: 'center' }}>Checking your location…</Muted>
            ) : null}
            <PunchNotice notice={gate.notice} onSettings={gate.openSettings} />
            <RegularisationLink today={t} onRequest={requestRegularisation} />
            <Muted style={{ fontSize: 12, textAlign: 'center' }}>The time is taken from the server when you punch.</Muted>
          </>
        )}
      </Card>

      {/* Web My Attendance shows the month KPIs and the calendar before the marked-attendance log. */}
      <View style={{ gap: 2 }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Attendance overview</Text>
        <Muted style={{ fontSize: 12.5 }}>{monthLabel}</Muted>
      </View>
      <AttendanceKpis month={month} year={year} />
      <AttendanceCalendar period={period} />

      <View style={{ gap: 2 }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>My marked attendance</Text>
        <Muted style={{ fontSize: 12.5 }}>
          {monthLabel}
          {list.length ? ` · ${list.length} ${list.length === 1 ? 'day' : 'days'}` : ''}
        </Muted>
      </View>
      <PunchTotals month={month} year={year} />

      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
        {punches.isLoading ? (
          <Loading />
        ) : punches.error ? (
          <View style={{ padding: 16 }}>
            <ErrorText>{errorMessage(punches.error, 'Could not load your punches.')}</ErrorText>
          </View>
        ) : !list.length ? (
          <View style={{ padding: 16, alignItems: 'center', gap: 6 }}>
            <Ionicons name="calendar-clear-outline" size={26} color={c.muted} />
            <Muted style={{ textAlign: 'center' }}>No punches in {monthLabel}.</Muted>
          </View>
        ) : (
          list.map((p, i) => (
            <PunchRow
              key={p.id ?? `${p.date}-${i}`}
              p={p}
              last={i === list.length - 1}
              canRemove={Boolean(t?.date) && p.date === t.date && !p.is_locked && Boolean(p.id)}
              onRemove={() => confirmRemove(p)}
            />
          ))
        )}
      </Card>
    </>
  );
}
