/* eslint-disable */
// Copied from hrms-frontenddev/src/features/attendance/data/geofence.js by scripts/sync-web-logic.js. Do not edit here.
import '@/web/setup';
/**
 * Office geofence for punching. GET /attendance/today returns `geofence`: { enabled, company_name, latitude,
 * longitude, radius_m }. When it is enabled the Punch in / Punch out buttons show only while the device is within
 * radius_m (100 m) of the office, and each punch sends the device position (the server checks it again and refuses
 * a punch from outside). A company without an office location has enabled = false: punching works as before.
 *
 * Shared with the mobile app (npm run sync:web copies this file), so both apps decide and word it the same way.
 * Only plain maths here: reading the position is the browser's / phone's job.
 */

/** Punching works only this close to the office (metres). The server's RADIUS_M, sent as geofence.radius_m. */
export const OFFICE_RADIUS_M = 100;

const EARTH_RADIUS_M = 6371008.8;
const rad = (deg) => (deg * Math.PI) / 180;

/** Great-circle (haversine) distance between two points, in metres. Same formula as the server. */
export function distanceMeters(lat1, lon1, lat2, lon2) {
  const dp = rad(lat2 - lat1);
  const dl = rad(lon2 - lon1);
  const a =
    Math.sin(dp / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** 640 → "640 m", 1234 → "1.2 km". */
export function formatDistance(metres) {
  return metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;
}

/** "20.296059, 85.824539" (6 decimals, about 10 cm). */
export function formatCoordinates(latitude, longitude) {
  return `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`;
}

/** "20.29, 85.82" or "20.29 85.82" (as copied from a map app) → { latitude, longitude }, else null. */
export function parseCoordinates(text) {
  const m = String(text ?? "")
    .trim()
    .match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const latitude = Number(m[1]);
  const longitude = Number(m[2]);
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

/** True when the company has an office location to punch within. */
export const geofenceOn = (geofence) =>
  Boolean(geofence?.enabled && geofence.latitude != null && geofence.longitude != null);

/**
 * Where the employee stands against the office geofence.
 * `position`: { latitude, longitude, accuracy, mocked } or null; `error`: "denied" | "unavailable" | "timeout" | null.
 * Returns { status, canPunch, distance, title, detail }, status being:
 *   off       – the company has no office location: punch as usual
 *   locating  – waiting for the first position
 *   denied    – location access is blocked
 *   error     – no position (GPS off, no signal, timed out)
 *   mocked    – the phone reports a fake (mock) location: the server refuses it too
 *   inside / outside – the device is within / beyond radius_m of the office
 *   approximate – the device knows its place only roughly (precise location off, a computer without GPS) and might
 *                 be at the office: ask for precise location instead of quoting a distance that may be wrong
 */
export function geofenceState(geofence, position, error) {
  if (!geofenceOn(geofence)) return { status: "off", canPunch: true, distance: null };
  const radius = geofence.radius_m || OFFICE_RADIUS_M;
  const office = geofence.company_name ? `the ${geofence.company_name} office` : "the office";
  if (!position) {
    if (error === "denied")
      return {
        status: "denied",
        canPunch: false,
        distance: null,
        title: "Location access is off",
        detail: `Allow location access to punch in and out. Punching works only within ${radius} m of ${office}.`,
      };
    if (error)
      return {
        status: "error",
        canPunch: false,
        distance: null,
        title: "Could not find your location",
        detail: "Turn on location (GPS) and try again.",
      };
    return {
      status: "locating",
      canPunch: false,
      distance: null,
      title: "Finding your location…",
      detail: `Punching works only within ${radius} m of ${office}.`,
    };
  }
  if (position.mocked)
    return {
      status: "mocked",
      canPunch: false,
      distance: null,
      title: "A fake location app is on",
      detail: "Turn off mock locations in your phone's settings to punch in and out.",
    };
  const distance = distanceMeters(
    geofence.latitude,
    geofence.longitude,
    position.latitude,
    position.longitude,
  );
  if (distance <= radius)
    return {
      status: "inside",
      canPunch: true,
      distance,
      title: "You are at the office",
      detail: `${formatDistance(distance)} from ${office}`,
    };
  // a rough position (accuracy wider than the radius) whose circle still reaches the office cannot tell either way
  if (position.accuracy > radius && distance - position.accuracy <= radius)
    return {
      status: "approximate",
      canPunch: false,
      distance,
      title: "We couldn't get your exact location",
      detail: `Turn on precise location (GPS), then tap Check again. Punching works within ${radius} m of ${office}.`,
    };
  return {
    status: "outside",
    canPunch: false,
    distance,
    title: `You are ${formatDistance(distance)} away from ${office}`,
    detail: `Punch in and punch out open when you are within ${radius} m of it.`,
  };
}

/** The position fields a punch request carries (nothing when there is no position). */
export function punchPosition(position) {
  if (!position) return {};
  return {
    latitude: position.latitude,
    longitude: position.longitude,
    ...(position.accuracy != null ? { accuracy: Math.round(position.accuracy * 10) / 10 } : {}),
    ...(position.mocked ? { is_mocked: true } : {}),
  };
}
