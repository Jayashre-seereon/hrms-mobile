import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useRouter } from 'expo-router';
import SelfDashboard from '@/features/dashboard/SelfDashboard';

/** "My Self-Service" / "My employee portal" (web /emp/dashboard) for people whose home is an admin dashboard. */
export default function MyDashboardScreen() {
  const router = useRouter();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <>
      <Stack.Screen options={{ headerShown: false, title: 'My Self-Service' }} />
      <SelfDashboard
        right={
          <Ionicons
            name="close"
            size={24}
            color="#FFFFFFCC"
            onPress={close}
            accessibilityLabel="Close"
            style={{ width: 40, textAlign: 'right' }}
          />
        }
      />
    </>
  );
}
