import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import * as Location from 'expo-location';

/**
 * Watches the phone's GPS position while `enabled` (the company has an office geofence) and stops when it turns off
 * or the screen closes. Web twin: hrms-frontenddev src/hooks/use-device-position.js.
 * Returns { position: { latitude, longitude, accuracy, mocked } | null, error, retry, openSettings }, error being
 * "denied" (permission refused), "unavailable" (location services off / no fix) or null.
 * Coming back to the app (e.g. from Settings after allowing location) tries again by itself.
 */
export function useDevicePosition(enabled) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    let watch = null;
    (async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!alive) return;
        if (permission.status !== 'granted') return setError('denied');
        if (!(await Location.hasServicesEnabledAsync())) return alive && setError('unavailable');
        const sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 },
          (loc) => {
            if (!alive) return;
            setPosition({
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
              accuracy: loc.coords.accuracy,
              mocked: Boolean(loc.mocked),
            });
            setError(null);
          },
          () => alive && setError('unavailable'),
        );
        if (alive) watch = sub;
        else sub.remove();
      } catch {
        if (alive) setError('unavailable');
      }
    })();
    return () => {
      alive = false;
      watch?.remove();
    };
  }, [enabled, attempt]);

  // back from Settings (permission, GPS or Precise location turned on): look again
  useEffect(() => {
    if (!enabled) return undefined;
    const sub = AppState.addEventListener('change', (state) => state === 'active' && retry());
    return () => sub.remove();
  }, [enabled, retry]);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  return { position, error, retry, openSettings };
}
