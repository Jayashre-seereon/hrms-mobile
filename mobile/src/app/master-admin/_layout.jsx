import { Stack } from 'expo-router';
import { ScreenBackdrop } from '@/ui/Backdrop';
import { useColors } from '@/ui/theme';
/** The catalogue lies under the form even after a reload, so the form keeps its back arrow. */
export const unstable_settings = { anchor: 'index' };
/** Platform Master Admin area: module catalogue only (no company, no HR screens). */
export default function MasterAdminLayout() {
  const c = useColors();
  return (
    <Stack
      screenLayout={({ children }) => <ScreenBackdrop>{children}</ScreenBackdrop>}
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
