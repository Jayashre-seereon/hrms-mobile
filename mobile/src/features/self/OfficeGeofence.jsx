import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from 'expo-router';
import { Text, View } from 'react-native';
import { useDevicePosition } from '@/lib/useDevicePosition';
import { Button } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { formatDistance, geofenceOn, geofenceState, punchPosition } from '@/web/features/attendance/data/geofence';

/**
 * The office geofence of a GET /attendance/today answer, for any screen with punch buttons (Attendance → Mark
 * attendance, the Home tab's Today card). Web twin: hrms-frontenddev features/attendance/components/OfficeGeofence.jsx.
 * GPS is watched only while the company has an office location and this screen is the one on display (tabs stay
 * mounted: Home and Attendance would otherwise both watch).
 * Returns { fence, retry, openSettings, punchFields, where }:
 *   fence       – geofenceState(): fence.canPunch says whether the punch buttons may show
 *   punchFields – the position fields to send with punch-in / punch-out ({} when there is no geofence)
 *   where       – "45 m from the … office · ±12 m" while inside, else ""
 */
export function useOfficeGeofence(geofence) {
  const focused = useIsFocused();
  const fenced = geofenceOn(geofence);
  const gps = useDevicePosition(fenced && focused);
  const fence = geofenceState(geofence, gps.position, gps.error);
  const accuracy = gps.position?.accuracy != null ? ` · ±${formatDistance(gps.position.accuracy)}` : '';
  return {
    fence,
    retry: gps.retry,
    openSettings: gps.openSettings,
    punchFields: fenced ? punchPosition(gps.position) : {},
    where: fence.status === 'inside' ? `${fence.detail}${accuracy}` : '',
  };
}

/**
 * Why Punch in / Punch out are hidden: the phone is outside the office geofence, its position is not known yet or
 * only roughly (Precise location off), location access is off or a fake location is on. Same wording as the web
 * (shared geofence.js).
 */
export function GeofenceNotice({ fence, onRetry, onSettings }) {
  const c = useColors();
  // not at the office yet / only a rough position (Precise location off): a warning, not an error
  const outside = fence.status === 'outside' || fence.status === 'approximate';
  const locating = fence.status === 'locating';
  const settings = ['denied', 'error', 'approximate'].includes(fence.status);
  const ink = outside ? c.warning : locating ? c.muted : c.danger;
  return (
    <View
      accessibilityRole="summary"
      style={{
        borderWidth: 1,
        borderColor: locating ? c.border : ink,
        backgroundColor: outside ? c.warningSoft : locating ? c.mutedBg : c.dangerSoft,
        borderRadius: 12,
        padding: 12,
        gap: 10,
      }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Ionicons
          name={locating || fence.status === 'approximate' ? 'locate-outline' : 'location-outline'}
          size={20}
          color={ink}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{fence.title}</Text>
          <Text style={{ color: c.muted, fontSize: 12.5 }}>{fence.detail}</Text>
        </View>
      </View>
      {locating ? null : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {settings ? (
            <View style={{ flex: 1 }}>
              <Button title="Open settings" icon="settings-outline" variant="outline" size="sm" onPress={onSettings} />
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <Button title="Check again" icon="refresh-outline" variant="outline" size="sm" onPress={onRetry} />
          </View>
        </View>
      )}
    </View>
  );
}
