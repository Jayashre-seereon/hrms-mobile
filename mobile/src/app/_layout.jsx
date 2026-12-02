import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '@/lib/webAlert';
import '@/lib/web-session';
import { isMasterAdmin } from '@/lib/access';
import { usePrefs } from '@/lib/prefs';
import { queryClient } from '@/lib/queryClient';
import { useSession } from '@/store/session';
import { AppDialog } from '@/ui/AppDialog';
import { useColors, useScheme } from '@/ui/theme';
SplashScreen.preventAutoHideAsync();
/** Navigation chrome in the brand / company colours (web theme). */
const navTheme = (base, c) => ({
  ...base,
  colors: { ...base.colors, primary: c.primary, background: c.background, card: c.card, text: c.text, border: c.border },
});
export default function RootLayout() {
  const scheme = useScheme();
  const userId = useSession((s) => s.me?.id ?? s.me?.user?.id);
  const c = useColors();
  const status = useSession((s) => s.status);
  const mustChangePassword = useSession((s) => s.mustChangePassword);
  const master = useSession((s) => isMasterAdmin(s.me));
  const bootstrap = useSession((s) => s.bootstrap);
  useEffect(() => {
    bootstrap();
  }, [bootstrap]);
  // Each person's light / dark, avatar and wallpaper choices.
  useEffect(() => {
    usePrefs.getState().load(userId);
  }, [userId]);
  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync();
  }, [status]);
  if (status === 'loading') return null; // splash screen stays visible
  const signedIn = status === 'signedIn';
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={navTheme(scheme === 'dark' ? DarkTheme : DefaultTheme, c)}>
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="login" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn && mustChangePassword}>
              <Stack.Screen name="change-password" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn && !mustChangePassword && master}>
              <Stack.Screen name="master-admin" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn && !mustChangePassword && !master}>
              <Stack.Screen name="(app)" />
            </Stack.Protected>
          </Stack>
          {/* Web preview only: Alert.alert as an in-app dialog (see lib/webAlert). */}
          <AppDialog />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
