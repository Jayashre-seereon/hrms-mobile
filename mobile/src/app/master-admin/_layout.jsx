import { Stack } from 'expo-router';
import { useColors } from '@/ui/theme';
/** Platform Master Admin area: module catalogue only (no company, no HR screens). */
export default function MasterAdminLayout() {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.card },
        headerTintColor: c.text,
        headerTitleStyle: { fontWeight: '600' },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: c.background },
      }}
    />
  );
}
