import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { Button } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { geofenceOn, geofenceState, punchPosition } from '@/web/features/attendance/data/geofence';

/** How long a tap on Punch waits for a GPS fix before saying it could not find the phone. */
const FIX_TIMEOUT_MS = 20000;

/**
 * One look at the phone's position for a punch: location permission, location services, then a fresh GPS fix.
 * Returns { position: { latitude, longitude, accuracy, mocked } | null, error: "denied" | "unavailable" | null }.
 */
async function currentPosition() {
  let timer;
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') return { position: null, error: 'denied' };
    if (!(await Location.hasServicesEnabledAsync())) return { position: null, error: 'unavailable' };
    const loc = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), FIX_TIMEOUT_MS);
      }),
    ]);
    return {
      position: {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        accuracy: loc.coords.accuracy,
        mocked: Boolean(loc.mocked),
      },
      error: null,
    };
  } catch {
    return { position: null, error: 'unavailable' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Punching against the office geofence of a GET /attendance/today answer, for any screen with punch buttons
 * (Attendance → Mark attendance, the Home tab's Today card). Web twin: hrms-frontenddev
 * features/attendance/components/OfficeGeofence.jsx. The buttons always show; the phone's position is read when one
 * is tapped (no GPS while the screen is only open):
 *   const gate = usePunchGate(today?.geofence);
 *   const fields = await gate.check();      // null: not punched, gate.notice says why
 *   if (fields) punchIn({ ...body, ...fields });
 * With an office location the fields are the position (the server checks it again); without one they are empty and
 * punching works as before. Returns { checking, notice, check, openSettings }.
 */
export function usePunchGate(geofence) {
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState(null);
  const check = async () => {
    setNotice(null);
    if (!geofenceOn(geofence)) return {};
    setChecking(true);
    try {
      const { position, error } = await currentPosition();
      const fence = geofenceState(geofence, position, error);
      if (!fence.canPunch) {
        setNotice(fence);
        return null;
      }
      return punchPosition(position);
    } finally {
      setChecking(false);
    }
  };
  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);
  return { checking, notice, check, openSettings };
}

/**
 * Opens the regularisation request screen (web regularisationTarget) from a GET /attendance/today answer: the open
 * punch's out time when punched in at a company with an office location (the employee cannot punch out where they
 * are), else a day with no punch (in + out time; today by default, the date can be changed).
 */
export function useRegularisationRequest(today) {
  const router = useRouter();
  return () => {
    const open = geofenceOn(today?.geofence) ? today?.active_punch : null;
    const p = open ? today.today_punches?.find((x) => x.id === open.id) : null;
    router.push({
      pathname: '/attendance/regularisation-new',
      params: open
        ? { punch_id: String(open.id), date: p?.date ?? today.date, in_time: p?.in_time ?? '', open: '1' }
        : { date: today?.date ?? '' },
    });
  };
}

/**
 * Why the last tap on Punch did not punch (`notice` from usePunchGate: outside the office, the position only rough,
 * location access or GPS off, a fake location on). Same wording as the web (shared geofence.js). "Open settings" when
 * location access or GPS is the fix.
 */
export function PunchNotice({ notice, onSettings }) {
  const c = useColors();
  if (!notice) return null;
  // not at the office / only a rough position (Precise location off): a warning, not an error
  const warn = notice.status === 'outside' || notice.status === 'approximate';
  const settings = notice.status === 'denied' || notice.status === 'error';
  const ink = warn ? c.warning : c.danger;
  return (
    <View
      accessibilityRole="summary"
      style={{
        borderWidth: 1,
        borderColor: ink,
        backgroundColor: warn ? c.warningSoft : c.dangerSoft,
        borderRadius: 12,
        padding: 12,
        gap: 10,
      }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Ionicons
          name={notice.status === 'approximate' ? 'locate-outline' : 'location-outline'}
          size={20}
          color={ink}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{notice.title}</Text>
          <Text style={{ color: c.muted, fontSize: 12.5 }}>{notice.detail}</Text>
        </View>
      </View>
      {settings ? (
        <Button title="Open settings" icon="settings-outline" variant="outline" size="sm" onPress={onSettings} />
      ) : null}
    </View>
  );
}

/**
 * "Request regularisation" under the punch buttons, wherever the employee is (not in a locked month). While today's
 * request (GET /attendance/today → today_request) is pending, or once it is approved, that is shown instead.
 */
export function RegularisationLink({ today, onRequest }) {
  const c = useColors();
  if (!today || today.locked || !onRequest) return null;
  const request = today.today_request;
  if (request?.status === 'PENDING')
    return (
      <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: '600', textAlign: 'center' }}>
        Regularisation request sent · waiting for approval
      </Text>
    );
  if (request?.status === 'APPROVED')
    return (
      <Text style={{ color: c.primary, fontSize: 12.5, fontWeight: '600', textAlign: 'center' }}>
        Your regularisation for today is approved
      </Text>
    );
  const ask = !geofenceOn(today.geofence)
    ? 'Missed a punch?'
    : today.is_punched_in
      ? "Can't punch out?"
      : "Can't punch in?";
  return (
    <Pressable onPress={onRequest} hitSlop={8} accessibilityRole="link" style={{ alignSelf: 'center' }}>
      <Text style={{ fontSize: 12.5, textAlign: 'center' }}>
        <Text style={{ color: c.muted }}>{ask} </Text>
        <Text style={{ color: c.primary, fontWeight: '700' }}>Request regularisation</Text>
      </Text>
    </Pressable>
  );
}
