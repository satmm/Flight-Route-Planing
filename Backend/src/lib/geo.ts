import { RouteContext, RouteNode } from '../domain/types';

const EARTH_RADIUS_KM = 6371;
export const KM_PER_NM = 1.852;

export interface LatLon {
  latitude: number;
  longitude: number;
}

const toRad = (value: number) => (value * Math.PI) / 180;
const toDeg = (value: number) => (value * 180) / Math.PI;
export const nodeToPoint = (node: RouteNode): LatLon => ({ latitude: node.lat, longitude: node.lon });

export function haversineKm(a: LatLon, b: LatLon): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function initialBearing(a: LatLon, b: LatLon): number {
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Point at fraction `f` (0..1) along the great circle from a to b. */
export function intermediatePoint(a: LatLon, b: LatLon, f: number): LatLon {
  const lat1 = toRad(a.latitude);
  const lon1 = toRad(a.longitude);
  const lat2 = toRad(b.latitude);
  const lon2 = toRad(b.longitude);
  const d = haversineKm(a, b) / EARTH_RADIUS_KM;
  if (d === 0) return { ...a };

  const A = Math.sin((1 - f) * d) / Math.sin(d);
  const B = Math.sin(f * d) / Math.sin(d);
  const x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
  const y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
  const z = A * Math.sin(lat1) + B * Math.sin(lat2);
  return {
    latitude: toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))),
    longitude: toDeg(Math.atan2(y, x)),
  };
}

/** Point reached by travelling `distanceKm` from `start` on an initial bearing. */
export function destinationPoint(start: LatLon, bearingDeg: number, distanceKm: number): LatLon {
  const delta = distanceKm / EARTH_RADIUS_KM;
  const theta = toRad(bearingDeg);
  const lat1 = toRad(start.latitude);
  const lon1 = toRad(start.longitude);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(delta) + Math.cos(lat1) * Math.sin(delta) * Math.cos(theta));
  const lon2 =
    lon1 + Math.atan2(Math.sin(theta) * Math.sin(delta) * Math.cos(lat1), Math.cos(delta) - Math.sin(lat1) * Math.sin(lat2));
  return { latitude: toDeg(lat2), longitude: ((toDeg(lon2) + 540) % 360) - 180 };
}

export function routeDistanceKm(nodes: RouteNode[]): number {
  let total = 0;
  for (let index = 0; index < nodes.length - 1; index += 1) {
    total += haversineKm(nodeToPoint(nodes[index]), nodeToPoint(nodes[index + 1]));
  }
  return total;
}

export function routeMidpoint(nodes: RouteNode[]): LatLon | null {
  if (!nodes.length) return null;
  if (nodes.length === 1) return nodeToPoint(nodes[0]);
  return intermediatePoint(nodeToPoint(nodes[0]), nodeToPoint(nodes[nodes.length - 1]), 0.5);
}

/** Where a live aircraft sits relative to the planned route. */
export function routeContextForPoint(nodes: RouteNode[], point: LatLon): RouteContext {
  if (nodes.length < 2) {
    return { distanceFromRouteKm: 0, progressPercent: 0, remainingDistanceKm: 0 };
  }

  const totalKm = routeDistanceKm(nodes);
  let traveledBeforeSegment = 0;
  let best = { distanceFromRouteKm: Number.POSITIVE_INFINITY, progressKm: 0 };

  for (let index = 0; index < nodes.length - 1; index += 1) {
    const start = nodes[index];
    const end = nodes[index + 1];
    const segmentKm = haversineKm(nodeToPoint(start), nodeToPoint(end));
    const projection = projectPointToSegment(start, end, point);
    const distanceFromRouteKm = haversineKm(projection, point);
    if (distanceFromRouteKm < best.distanceFromRouteKm) {
      best = { distanceFromRouteKm, progressKm: traveledBeforeSegment + segmentKm * projection.factor };
    }
    traveledBeforeSegment += segmentKm;
  }

  return {
    distanceFromRouteKm: round(best.distanceFromRouteKm, 2),
    progressPercent: round(clamp((best.progressKm / (totalKm || 1)) * 100, 0, 100), 1),
    remainingDistanceKm: round(Math.max(0, totalKm - best.progressKm), 2),
  };
}

/** Planar projection — accurate enough for "distance off the segment" at route scale. */
function projectPointToSegment(start: RouteNode, end: RouteNode, point: LatLon): LatLon & { factor: number } {
  const dx = end.lon - start.lon;
  const dy = end.lat - start.lat;
  const lengthSquared = dx * dx + dy * dy || 1;
  const factor = clamp(((point.longitude - start.lon) * dx + (point.latitude - start.lat) * dy) / lengthSquared, 0, 1);
  return { latitude: start.lat + dy * factor, longitude: start.lon + dx * factor, factor };
}

/**
 * Generates evenly spaced waypoints between two airports along the great circle.
 * `lateralOffsetKm` bows the path sideways (positive = right of track), peaking at
 * the midpoint — used to model economy / weather-avoidance alternatives.
 */
export function interpolateRoute(from: RouteNode, to: RouteNode, waypointCount = 4, lateralOffsetKm = 0): RouteNode[] {
  const nodes: RouteNode[] = [from];
  for (let index = 1; index <= waypointCount; index += 1) {
    const fraction = index / (waypointCount + 1);
    let point = intermediatePoint(nodeToPoint(from), nodeToPoint(to), fraction);
    if (lateralOffsetKm !== 0) {
      const track = initialBearing(point, nodeToPoint(to));
      point = destinationPoint(point, track + 90, lateralOffsetKm * Math.sin(Math.PI * fraction));
    }
    nodes.push({
      ident: `WPT${index}`,
      name: `Enroute waypoint ${index}`,
      lat: round(point.latitude, 4),
      lon: round(point.longitude, 4),
      type: 'waypoint',
    });
  }
  nodes.push(to);
  return nodes;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round(value: number, digits: number): number {
  return Number(value.toFixed(digits));
}
