import { Stack } from 'expo-router';
import SelfDashboard from '@/features/dashboard/SelfDashboard';

/** "My Self-Service" / "My employee portal" (web /emp/dashboard) for people whose home is an admin dashboard. */
export default function MyDashboardScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false, title: 'My Self-Service' }} />
      <SelfDashboard back />
    </>
  );
}
