import { Stack } from 'expo-router';
import { ScreenBackdrop } from '@/ui/Backdrop';
import { MenuSheet } from '@/ui/MenuSheet';
import { SideMenu } from '@/ui/SideMenu';
import { useColors } from '@/ui/theme';

/** Known screen titles (shown at once, before the screen's own <Header> sets its title). */
const TITLES = {
  'referrals/[id]': 'Referral',
  'leave/apply': 'Apply leave',
  'leave/approvals': 'Leave approvals',
  'timesheets/approvals': 'Timesheet approvals',
  'attendance/history': 'Attendance history',
  'attendance/punches': 'My punches',
  resignation: 'Resignation & Exit',
  'resignation/apply': 'Apply for resignation',
  'resignation-approvals': 'Resignation approvals',
  'resignation-approvals/fnf/[id]': 'Full & Final',
};
const SEGMENT = { new: 'New', edit: 'Edit', form: 'Details', '[id]': 'Details', index: '' };
/** "helpdesk/index" → "Helpdesk"; "[type]/[id]" → "Details" — never the raw file path. */
function titleOf(name) {
  const route = name.replace(/\/index$/, '');
  if (TITLES[route]) return TITLES[route];
  const parts = route.split('/').filter((x) => x && x !== 'index');
  const last = parts[parts.length - 1] ?? '';
  if (SEGMENT[last] !== undefined) return SEGMENT[last] || 'Details';
  if (/^\[.*\]$/.test(last)) return 'Details';
  return last.replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase());
}
/**
 * The tabs always lie underneath a screen, also when it is opened straight from its address or the app reloads on it:
 * the header then still has its back arrow, and "go back" has somewhere to go.
 */
export const unstable_settings = { anchor: '(tabs)' };

/**
 * Signed-in area: bottom tabs + every module screen pushed on top of them.
 * Module screens set their own title with <Stack.Screen options={{ title }} /> (see ui/components → Header).
 */
export default function AppLayout() {
  const c = useColors();
  return (
    <>
      <Stack
        screenLayout={({ children }) => <ScreenBackdrop>{children}</ScreenBackdrop>}
        screenOptions={({ route }) => ({
          title: titleOf(route.name),
          headerShown: true,
          headerStyle: { backgroundColor: c.card },
          headerTintColor: c.text,
          headerTitleStyle: { fontWeight: '600' },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: c.background },
        })}>
        {/* The title is what the back arrow is called (long-press menu, screen readers). */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
      </Stack>
      {/* Web-style sidebar, opened from the ☰ button. */}
      <SideMenu />
      {/* Every sidebar entry as a bottom sheet, opened from the Menu tab. */}
      <MenuSheet />
    </>
  );
}
