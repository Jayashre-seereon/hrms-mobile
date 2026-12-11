import { useRouter } from 'expo-router';
import { AttendanceHistoryBody } from '@/features/self/AttendanceHistoryBody';
import { useAttendanceRefresh } from '@/features/self/useAttendanceRefresh';
import { Card, Muted } from '@/ui/components';
import { Header, MenuRow, Page } from '@/ui/kit';

/**
 * My attendance history (web: MyAttendanceView — KPIs, day/week/month calendar, monthly history).
 * The content is AttendanceHistoryBody, also the first section of the Attendance tab.
 */
export default function AttendanceHistoryScreen() {
  const router = useRouter();
  const { refreshing, onRefresh } = useAttendanceRefresh();
  return (
    <Page onRefresh={onRefresh} refreshing={refreshing}>
      <Header title="My attendance history" />
      <Muted>Day, week and month view of your attendance along with work hours and overtime.</Muted>

      <Card style={{ paddingVertical: 4 }}>
        <MenuRow
          icon="finger-print-outline"
          label="My punches"
          hint="Punch log, biometric punch, remove today's punch"
          onPress={() => router.push('/attendance/punches')}
        />
      </Card>

      <AttendanceHistoryBody />
    </Page>
  );
}
