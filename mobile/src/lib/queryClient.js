import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

/*
 * The web reloads lists when the browser window regains focus (e.g. web MyPayslipsView). On a phone that is the app
 * coming back to the foreground. TanStack Query's default listener uses the browser's `visibilitychange`, so the web
 * preview keeps it; native apps have no window events, so feed it AppState instead. Only mounted queries that are
 * stale (staleTime below) refetch, and going to the background pauses refetchInterval timers.
 */
if (Platform.OS !== 'web') {
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (state) => setFocused(state === 'active'));
    return () => subscription.remove();
  });
}

/** One shared cache, so switching company (Super Admin) or signing out can drop every fetched list. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry network blips once; a 4xx (403 no profile, 404…) will not change on retry.
      retry: (count, error) => count < 1 && !(error?.response?.status >= 400 && error?.response?.status < 500),
      staleTime: 30_000,
    },
  },
});
