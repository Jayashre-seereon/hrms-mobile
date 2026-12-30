import { focusManager } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { keepAccessFresh } from '@/store/session';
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
  warnings: 'My Warnings',
  resignation: 'Resignation & Exit',
  'resignation/apply': 'Apply for resignation',
  'resignation-approvals': 'Resignation approvals',
  'resignation-approvals/fnf/[id]': 'Full & Final',
  'my-assets/new': 'Request an asset',
  'my-assets/approvals': 'Assignment requests',
  'my-assets/[id]': 'Asset request',
  'my-claims': 'Claims & Insurance',
  'reimbursements/new': 'New reimbursement',
  'reimbursements/new-for': 'New claim',
  'reimbursements/approvals': 'Reimbursement requests',
  'reimbursements/[id]': 'Reimbursement',
};
/** Forms to fill in: they rise from the bottom and go back down. Every other screen comes from the right and returns there. */
const FORM = /(^|[/-])(new|new-for|apply)$/;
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
  // Back in the app: the menu follows roles and modules changed meanwhile (lib/queryClient links focus to AppState).
  useEffect(() => focusManager.subscribe((focused) => focused && keepAccessFresh()), []);
  return (
    <>
      <Stack
        screenLayout={({ children }) => <ScreenBackdrop>{children}</ScreenBackdrop>}
        screenOptions={({ route }) => ({
          title: titleOf(route.name),
          headerShown: true,
          animation: FORM.test(route.name) ? 'slide_from_bottom' : 'ios_from_right',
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
