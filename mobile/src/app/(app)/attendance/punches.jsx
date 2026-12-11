import { MarkAttendanceBody } from '@/features/self/MarkAttendanceBody';
import { useAttendanceRefresh } from '@/features/self/useAttendanceRefresh';
import { Header, Page } from '@/ui/kit';

/**
 * My punches (web: MyAttendanceView → MarkAttendanceCard + My marked attendance).
 * The content is MarkAttendanceBody, also the "Mark attendance" section of the Attendance tab.
 */
export default function MyPunchesScreen() {
  const { refreshing, onRefresh } = useAttendanceRefresh();
  return (
    <Page onRefresh={onRefresh} refreshing={refreshing}>
      <Header title="My punches" />
      <MarkAttendanceBody />
    </Page>
  );
}
