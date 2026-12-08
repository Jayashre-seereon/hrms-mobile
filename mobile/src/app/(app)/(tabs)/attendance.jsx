import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, Text, View } from 'react-native';
import { getMyPunches, getTodayStatus, punchIn, punchOut } from '@/api/attendance';
import { ShiftNotes } from '@/features/self/AttendanceExtras';
import { LinkText } from '@/features/self/parts';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { TabHeader } from '@/ui/BackButton';
import { Button, Card, ErrorText, Field, Loading, Muted, Screen } from '@/ui/components';
import { fmtDate, fmtTime } from '@/ui/format';
import { isNoEmployeeProfile, NoEmployeeProfile } from '@/ui/NoEmployeeProfile';
import { useColors } from '@/ui/theme';
const QUICK_LINKS = [
  { label: 'Regularise', href: '/attendance/regularisation', icon: 'time-outline' },
  // HR punch corrections: an Edit grant on the Attendance screen (web AttendanceView canCorrectPunches).
  { label: 'Corrections', href: '/attendance/corrections', icon: 'create-outline', screen: 'attendance.daily.attendance-log', action: 'Edit' },
  { label: 'Comp-off', href: '/attendance/comp-off', icon: 'swap-horizontal-outline' },
  { label: 'Timesheets', href: '/timesheets', icon: 'document-text-outline' },
  { label: 'History', href: '/attendance/history', icon: 'calendar-outline' },
];
// Same manual-punch location text as attendance/punches.jsx (web MarkAttendanceCard: "Self-marked · Web portal").
const MANUAL_LOCATION = 'Self-marked · Mobile app';
export default function AttendanceScreen() {
  const c = useColors();
  const qc = useQueryClient();
  const router = useRouter();
  const { canScreen } = useAccess();
  const quickLinks = QUICK_LINKS.filter((l) => !l.screen || canScreen(l.screen, l.action));
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const today = useQuery({ queryKey: ['attendance', 'today'], queryFn: getTodayStatus });
  const punches = useQuery({
    queryKey: ['attendance', 'punches', year, month],
    queryFn: () => getMyPunches({ month, year }),
  });
  const [note, setNote] = useState('');
  // Server `warning` of the last punch-in (web MarkAttendanceCard shows it until the punch-out).
  const [warning, setWarning] = useState('');
  const refreshAll = () => qc.invalidateQueries({ queryKey: ['attendance'] });
  const onError = (fallback) => (err) => {
    const status = err?.response?.status;
    Alert.alert('Attendance', status === 423 ? 'Attendance for this month is locked.' : errorMessage(err, fallback));
  };
  // Same body and confirmation as attendance/punches.jsx (web MarkAttendanceCard punchIn / punchOut).
  const doPunchIn = useMutation({
    mutationFn: () => punchIn({ source: 'MANUAL', location_name: MANUAL_LOCATION, note: note.trim() || undefined }),
    onSuccess: (rec) => {
      setNote('');
      setWarning(rec?.warning || '');
      const at = String(rec?.in_time ?? '').slice(0, 5) || 'now';
      Alert.alert('Attendance', `Punched in at ${at} · ${rec?.source || 'Manual'}`);
      refreshAll();
    },
    onError: onError('Failed to punch in'),
  });
  const doPunchOut = useMutation({
    mutationFn: () => punchOut({ note: note.trim() || undefined }),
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
  const t = today.data;
  const punchedIn = Boolean(t?.is_punched_in);
  const locked = Boolean(t?.locked);
  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={today.isRefetching || punches.isRefetching} onRefresh={refreshAll} />
      }>
      <TabHeader title="Attendance" />

      <Card style={{ alignItems: 'center', gap: 12 }}>
        <Text style={{ fontSize: 36, fontWeight: '700', color: c.text }}>
          {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
        <Muted>{now.toDateString()}</Muted>
        {today.isLoading ? (
          <Loading />
        ) : isNoEmployeeProfile(today.error) ? (
          <NoEmployeeProfile />
        ) : today.error ? (
          <ErrorText>{errorMessage(today.error, 'Could not load today’s status.')}</ErrorText>
        ) : (
          <>
            <Muted>
              {punchedIn ? `Punched in at ${fmtTime(t?.active_punch?.in_time)}` : 'Not punched in'}
              {locked ? ' · Month locked' : ''}
            </Muted>
            <ShiftNotes today={t} />
            {warning ? (
              <View
                style={{
                  alignSelf: 'stretch',
                  borderWidth: 1,
                  borderColor: c.warning,
                  backgroundColor: c.warningSoft,
                  borderRadius: 10,
                  padding: 10,
                }}>
                <Text style={{ color: c.text, fontSize: 12.5 }}>{warning}</Text>
              </View>
            ) : null}
            <View style={{ alignSelf: 'stretch', gap: 8 }}>
              <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Client visit, WFH…" />
              {!punchedIn ? <Muted style={{ fontSize: 12 }}>📍 {MANUAL_LOCATION}</Muted> : null}
            </View>
            <View style={{ alignSelf: 'stretch' }}>
              {punchedIn ? (
                <Button
                  title="Punch out"
                  variant="danger"
                  onPress={() => doPunchOut.mutate()}
                  loading={doPunchOut.isPending}
                  disabled={locked}
                />
              ) : (
                <Button
                  title="Punch in"
                  onPress={() => doPunchIn.mutate()}
                  loading={doPunchIn.isPending}
                  disabled={locked}
                />
              )}
            </View>
          </>
        )}
      </Card>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {quickLinks.map((l) => (
          <Pressable
            key={l.href}
            onPress={() => router.push(l.href)}
            style={({ pressed }) => ({
              flex: 1,
              alignItems: 'center',
              gap: 6,
              paddingVertical: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.card,
              opacity: pressed ? 0.7 : 1,
            })}>
            <Ionicons name={l.icon} size={22} color={c.primary} />
            <Text style={{ color: c.text, fontSize: 12, fontWeight: '500' }}>{l.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>This month</Text>
      <LinkText
        label="Punch log, biometric punch and CSV / PDF export →"
        onPress={() => router.push('/attendance/punches')}
      />
      {punches.isLoading ? (
        <Loading />
      ) : punches.error ? (
        <ErrorText>{errorMessage(punches.error, 'Could not load your punches.')}</ErrorText>
      ) : !punches.data?.length ? (
        <Muted>No punches yet this month.</Muted>
      ) : (
        punches.data.map((p, i) => (
          <Card key={p.id ?? `${p.date}-${i}`} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: c.text, fontWeight: '600' }}>{fmtDate(p.date)}</Text>
              {p.verdict ? <Muted>{String(p.verdict)}</Muted> : null}
            </View>
            <Muted>
              In {fmtTime(p.in_time)} · Out {fmtTime(p.out_time)}
              {p.late_mins ? ` · Late ${p.late_mins}m` : ''}
            </Muted>
          </Card>
        ))
      )}
    </Screen>
  );
}
