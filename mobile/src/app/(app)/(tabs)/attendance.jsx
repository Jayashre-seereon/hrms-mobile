import { useLocalSearchParams, useRouter } from 'expo-router';
import { RefreshControl } from 'react-native';
import { AttendanceHistoryBody } from '@/features/self/AttendanceHistoryBody';
import { MarkAttendanceBody } from '@/features/self/MarkAttendanceBody';
import { useAttendanceRefresh } from '@/features/self/useAttendanceRefresh';
import { useAccess } from '@/lib/access';
import { TabHeader } from '@/ui/BackButton';
import { Card, Muted, Screen } from '@/ui/components';
import { MenuRow, Segments } from '@/ui/kit';

/**
 * Attendance tab — the web My Attendance page in three sections:
 *  - History (default): KPIs, day/week/month calendar, register totals and monthly history.
 *  - Mark attendance: manual / biometric punch plus "My marked attendance" (month log, totals, export).
 *  - Requests: regularisation, comp-off, timesheets and, for HR, punch corrections.
 * `?section=mark` opens Mark attendance (dashboard "Go to punch in").
 */
const SECTIONS = [
  { value: 'history', label: 'History' },
  { value: 'mark', label: 'Mark attendance' },
  { value: 'requests', label: 'Requests' },
];
const REQUESTS = [
  {
    label: 'Regularisation',
    hint: 'Fix a missed or wrong punch',
    href: '/attendance/regularisation',
    icon: 'time-outline',
  },
  {
    label: 'Comp-off',
    hint: 'Ask for comp-off for extra days worked',
    href: '/attendance/comp-off',
    icon: 'swap-horizontal-outline',
  },
  { label: 'Timesheets', hint: 'Log your hours', href: '/timesheets', icon: 'document-text-outline' },
  // HR punch corrections: an Edit grant on the Attendance screen (web AttendanceView canCorrectPunches).
  {
    label: 'Corrections',
    hint: 'Correct employee punches (HR)',
    href: '/attendance/corrections',
    icon: 'create-outline',
    screen: 'attendance.daily.attendance-log',
    action: 'Edit',
  },
];

export default function AttendanceScreen() {
  const router = useRouter();
  const { section: param } = useLocalSearchParams();
  const section = SECTIONS.some((s) => s.value === param) ? param : 'history';
  const { canScreen } = useAccess();
  const requests = REQUESTS.filter((r) => !r.screen || canScreen(r.screen, r.action));
  const { refreshing, onRefresh } = useAttendanceRefresh();

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <TabHeader title="Attendance" />
      <Segments value={section} options={SECTIONS} onChange={(v) => router.setParams({ section: v })} />

      {section === 'history' ? <AttendanceHistoryBody /> : null}
      {section === 'mark' ? <MarkAttendanceBody /> : null}
      {section === 'requests' ? (
        <>
          <Muted>Ask for a change to your attendance, or log your hours.</Muted>
          <Card style={{ paddingVertical: 4 }}>
            {requests.map((r) => (
              <MenuRow key={r.href} icon={r.icon} label={r.label} hint={r.hint} onPress={() => router.push(r.href)} />
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
