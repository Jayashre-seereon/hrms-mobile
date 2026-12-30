import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { ScreenBackdrop } from '@/ui/Backdrop';
import { useMenuSheet } from '@/ui/MenuSheet';
import { useColors } from '@/ui/theme';
/** Outline icon, filled while its tab is open. */
const icon =
  (name) =>
  ({ color, size, focused }) => <Ionicons name={focused ? name : `${name}-outline`} color={color} size={size} />;
/** Bottom tabs: Home, Attendance, Menu (slides the menu sheet up), Profile. */
export default function TabsLayout() {
  const c = useColors();
  const showMenu = useMenuSheet((s) => s.show);
  return (
    <Tabs
      // The back arrow returns to the tab the person came from.
      backBehavior="history"
      screenLayout={({ children }) => <ScreenBackdrop>{children}</ScreenBackdrop>}
      screenOptions={{
        headerShown: false,
        // The tabs slide a little towards the side of the tab that was tapped.
        animation: 'shift',
        tabBarActiveTintColor: c.primary,
        tabBarLabelStyle: { fontWeight: '600', fontSize: 11 },
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="attendance" options={{ title: 'Attendance', tabBarIcon: icon('finger-print') }} />
      <Tabs.Screen
        name="more"
        options={{ title: 'Menu', tabBarIcon: icon('grid') }}
        listeners={{
          tabPress: (e) => {
            // The Menu tab slides the menu sheet up instead of switching screens.
            e.preventDefault();
            showMenu();
          },
        }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person-circle') }} />
      {/* My Leave is no longer a tab: it is the stack screen (app)/leave/index.jsx. */}
    </Tabs>
  );
}
