/**
 * Sunrise / sunset from the standard solar position equations (the same model as
 * SunCalc / NOAA, accurate to about a minute). Computed locally, so the route
 * intelligence endpoint needs no external API for daylight data.
 */
import { SunWindow } from '../domain/types';

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const J1970 = 2440588;
const J2000 = 2451545;
const OBLIQUITY = RAD * 23.4397;
/** Sun's upper limb on the horizon, corrected for refraction. */
const SUNRISE_ALTITUDE = RAD * -0.833;

const toJulian = (date: Date) => date.valueOf() / DAY_MS - 0.5 + J1970;
const fromJulian = (julian: number) => new Date((julian + 0.5 - J1970) * DAY_MS);

/** Returns null during polar day / polar night when the sun never crosses the horizon. */
export function computeSunWindow(latitude: number, longitude: number, date = new Date()): SunWindow | null {
  const lw = RAD * -longitude;
  const phi = RAD * latitude;
  const days = toJulian(date) - J2000;

  const cycle = Math.round(days - 0.0009 - lw / (2 * Math.PI));
  const approxTransit = 0.0009 + lw / (2 * Math.PI) + cycle;
  const meanAnomaly = RAD * (357.5291 + 0.98560028 * approxTransit);
  const center = RAD * (1.9148 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly) + 0.0003 * Math.sin(3 * meanAnomaly));
  const eclipticLongitude = meanAnomaly + center + RAD * 102.9372 + Math.PI;
  const declination = Math.asin(Math.sin(eclipticLongitude) * Math.sin(OBLIQUITY));
  const solarNoon = J2000 + approxTransit + 0.0053 * Math.sin(meanAnomaly) - 0.0069 * Math.sin(2 * eclipticLongitude);

  const cosHourAngle =
    (Math.sin(SUNRISE_ALTITUDE) - Math.sin(phi) * Math.sin(declination)) / (Math.cos(phi) * Math.cos(declination));
  if (cosHourAngle < -1 || cosHourAngle > 1) return null;

  const hourAngle = Math.acos(cosHourAngle);
  const setTransit = 0.0009 + (hourAngle + lw) / (2 * Math.PI) + cycle;
  const sunset = J2000 + setTransit + 0.0053 * Math.sin(meanAnomaly) - 0.0069 * Math.sin(2 * eclipticLongitude);
  const sunrise = solarNoon - (sunset - solarNoon);

  return { sunriseUtc: fromJulian(sunrise).toISOString(), sunsetUtc: fromJulian(sunset).toISOString() };
}

export function isNight(window: SunWindow | null, at = new Date()): boolean {
  if (!window) return false;
  return at < new Date(window.sunriseUtc) || at > new Date(window.sunsetUtc);
}
