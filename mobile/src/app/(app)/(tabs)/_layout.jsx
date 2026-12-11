import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { ScreenBackdrop } from '@/ui/Backdrop';
import { useSideMenu } from '@/ui/SideMenu';
import { useColors } from '@/ui/theme';
const icon =
  (name) =>
  ({ color, size }) => <Ionicons name={name} color={color} size={size} />;
export default function TabsLayout() {
  const c = useColors();
  const showMenu = useSideMenu((s) => s.show);
  return (
    <Tabs
      // The back arrow returns to the tab the person came from.
      backBehavior="history"
      screenLayout={({ children }) => <ScreenBackdrop>{children}</ScreenBackdrop>}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarLabelStyle: { fontWeight: '600', fontSize: 11 },
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="attendance" options={{ title: 'Attendance', tabBarIcon: icon('finger-print-outline') }} />
      <Tabs.Screen name="leave" options={{ title: 'Leave', tabBarIcon: icon('calendar-outline') }} />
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
