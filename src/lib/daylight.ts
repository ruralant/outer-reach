/**
 * The sun's path over one day, for the arc drawn beside every blog post. Plain spherical
 * astronomy, good to a few minutes, which is more than a drawing 200 pixels wide can show.
 */

/** A round figure for north-western Europe: the arcs only need the feel of its seasons */
const LATITUDE = 52;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;

const sinLat = Math.sin(rad(LATITUDE));
const cosLat = Math.cos(rad(LATITUDE));

/** How far north of the equator the sun stands, in radians */
function declination(date: Date) {
  const day = (date.valueOf() - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86_400_000;
  return rad(-23.44) * Math.cos(((2 * Math.PI) / 365.24) * (day + 10));
}

/** Height of the sun above the horizon, in degrees, at an hour of solar time (noon is 12) */
export function sunHeight(date: Date, hour: number) {
  const d = declination(date);
  return deg(Math.asin(sinLat * Math.sin(d) + cosLat * Math.cos(d) * Math.cos(rad((hour - 12) * 15))));
}

/** Hours between sunrise and sunset, counting from the sun's upper edge as almanacs do */
export function daylightHours(date: Date) {
  const d = declination(date);
  const cosHour = (Math.sin(rad(-0.833)) - sinLat * Math.sin(d)) / (cosLat * Math.cos(d));
  return (2 * deg(Math.acos(Math.min(1, Math.max(-1, cosHour))))) / 15;
}
