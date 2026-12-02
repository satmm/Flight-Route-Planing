export type LatLngTuple = [number, number];

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** Densifies a segment along the great circle so long legs render as true arcs. */
export function greatCircleSegment(from: LatLngTuple, to: LatLngTuple, steps = 32): LatLngTuple[] {
  const [lat1, lon1] = [toRad(from[0]), toRad(from[1])];
  const [lat2, lon2] = [toRad(to[0]), toRad(to[1])];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2));
  if (d < 1e-6) return [from, to];

  const points: LatLngTuple[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
    const y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
    const z = A * Math.sin(lat1) + B * Math.sin(lat2);
    points.push([toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))), toDeg(Math.atan2(y, x))]);
  }
  return points;
}

/**
 * Full route polyline through every waypoint. Longitudes are unwrapped so a path
 * crossing the antimeridian draws continuously instead of jumping across the map.
 */
export function routePolyline(points: LatLngTuple[], stepsPerLeg = 24): LatLngTuple[] {
  const path: LatLngTuple[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const leg = greatCircleSegment(points[i], points[i + 1], stepsPerLeg);
    path.push(...(i === 0 ? leg : leg.slice(1)));
  }
  if (points.length === 1) path.push(points[0]);

  for (let i = 1; i < path.length; i += 1) {
    const delta = path[i][1] - path[i - 1][1];
    if (delta > 180) path[i] = [path[i][0], path[i][1] - 360];
    else if (delta < -180) path[i] = [path[i][0], path[i][1] + 360];
  }
  return path;
}
