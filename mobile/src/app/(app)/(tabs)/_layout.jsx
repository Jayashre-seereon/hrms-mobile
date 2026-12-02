import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { OrgModeGate } from '@/features/nav/OrgModeGate';
import { isOrgUser } from '@/lib/access';
import { useSession } from '@/store/session';
import { ScreenBackdrop } from '@/ui/Backdrop';
import { useSideMenu } from '@/ui/SideMenu';
import { useColors } from '@/ui/theme';
const icon =
  (name) =>
  ({ color, size }) => <Ionicons name={name} color={color} size={size} />;
export default function TabsLayout() {
  const c = useColors();
  const me = useSession((s) => s.me);
  const showMenu = useSideMenu((s) => s.show);
  // Admins work in the web's admin portal: Dashboard, Menu and Profile. Their own attendance and leave are under
  // "My Workspace" in the menu.
  const admin = isOrgUser(me);
  // Hide only the button: `href: null` would send these screens straight back to the dashboard.
  const noButton = admin ? { tabBarItemStyle: { display: 'none' } } : null;
  return (
    <Tabs
      // The back arrow returns to the tab the person came from.
      backBehavior="history"
      screenLayout={({ children, route }) => (
        <ScreenBackdrop>
          <OrgModeGate route={route}>{children}</OrgModeGate>
        </ScreenBackdrop>
      )}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarLabelStyle: { fontWeight: '600', fontSize: 11 },
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
      }}>
      <Tabs.Screen name="index" options={{ title: admin ? 'Dashboard' : 'Home', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen
        name="attendance"
        options={{ title: 'Attendance', tabBarIcon: icon('finger-print-outline'), ...noButton }}
      />
      <Tabs.Screen
        name="leave"
        options={{ title: 'Leave', tabBarIcon: icon('calendar-outline'), ...noButton }}
      />
      <Tabs.Screen
        name="more"
        options={{ title: 'Menu', tabBarIcon: icon('menu-outline') }}
        listeners={{
          tabPress: (e) => {
            // Like the web sidebar: the Menu tab slides the full menu in instead of switching screens.
            e.preventDefault();
            showMenu();
          },
        }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person-circle-outline') }} />
    </Tabs>
  );
}
