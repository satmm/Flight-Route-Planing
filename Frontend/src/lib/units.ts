const KM_PER_NM = 1.852;

export const kmToNm = (km: number) => km / KM_PER_NM;
export const msToKnots = (ms: number) => ms * 1.943844;
export const metersToFeet = (m: number) => m * 3.28084;

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

export const formatInt = (value: number) => integer.format(Math.round(value));
export const formatDecimal = (value: number) => oneDecimal.format(value);

/** 147 → "2h 27m" */
export function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round(totalMinutes % 60);
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

/** ISO → "09:42Z" */
export function formatZulu(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}Z`;
}

/** Feet → "FL350" above the transition level, otherwise "4,500 ft". */
export function formatAltitude(feet: number): string {
  if (feet >= 18_000) return `FL${String(Math.round(feet / 100)).padStart(3, '0')}`;
  return `${formatInt(feet)} ft`;
}

export function formatRelative(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes}m ago` : `${Math.round(minutes / 60)}h ago`;
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const toCompassPoint = (degrees: number) => COMPASS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];
