import { useTheme } from '@mui/material';
import L from 'leaflet';
import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import { LatLngTuple } from '../../../lib/geo';

const PLANE_PATH = 'M12 1.5c.9 0 1.5.8 1.5 1.8v5.9l8 4.8v2.2l-8-2.4v5l2.4 1.8v1.7L12 21.4l-3.9.9v-1.7l2.4-1.8v-5l-8 2.4v-2.2l8-4.8V3.3c0-1 .6-1.8 1.5-1.8z';
const PAUSE_AT_ARRIVAL_MS = 1400;

/** Cumulative distance along the path (planar degrees, latitude-corrected — good enough for pacing). */
function cumulativeLengths(path: LatLngTuple[]): number[] {
  const lengths = [0];
  for (let i = 1; i < path.length; i += 1) {
    const [lat1, lon1] = path[i - 1];
    const [lat2, lon2] = path[i];
    const dx = (lon2 - lon1) * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
    lengths.push(lengths[i - 1] + Math.hypot(dx, lat2 - lat1));
  }
  return lengths;
}

/**
 * An aircraft that flies the planned route departure → arrival on a loop, with the
 * flown portion drawn as a solid trail. Runs entirely on Leaflet layers inside a
 * requestAnimationFrame loop so React never re-renders per frame.
 */
export function RouteFlightAnimation({ path }: { path: LatLngTuple[] }) {
  const map = useMap();
  const theme = useTheme();
  const color = theme.palette.primary.main;
  const outline = theme.palette.background.paper;

  useEffect(() => {
    if (path.length < 2) return;

    const lengths = cumulativeLengths(path);
    const total = lengths[lengths.length - 1];
    // 10–22 s per crossing regardless of route length.
    const durationMs = Math.min(22_000, Math.max(10_000, total * 900));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const trail = L.polyline([], { color, weight: 3.5, opacity: 1, lineCap: 'round', interactive: false }).addTo(map);
    const icon = L.divIcon({
      className: '',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      html: `<div class="riq-flyer"><svg viewBox="0 0 24 24" width="30" height="30"><path d="${PLANE_PATH}" fill="${color}" stroke="${outline}" stroke-width="1.2" stroke-linejoin="round"/></svg></div>`,
    });
    const plane = L.marker(path[0], { icon, interactive: false, keyboard: false, zIndexOffset: 2000 }).addTo(map);

    const place = (progress: number) => {
      const target = progress * total;
      let i = 1;
      while (i < lengths.length - 1 && lengths[i] < target) i += 1;
      const segment = lengths[i] - lengths[i - 1] || 1;
      const f = Math.min(1, Math.max(0, (target - lengths[i - 1]) / segment));
      const [lat1, lon1] = path[i - 1];
      const [lat2, lon2] = path[i];
      const position: LatLngTuple = [lat1 + (lat2 - lat1) * f, lon1 + (lon2 - lon1) * f];

      plane.setLatLng(position);
      trail.setLatLngs([...path.slice(0, i), position]);

      // Heading from projected screen points so the nose follows the drawn line at any zoom.
      const a = map.latLngToLayerPoint(path[i - 1]);
      const b = map.latLngToLayerPoint(path[i]);
      const angle = (Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI;
      const svg = plane.getElement()?.querySelector('svg');
      if (svg) svg.style.transform = `rotate(${angle}deg)`;
    };

    if (reduceMotion) {
      place(0.5);
      return () => {
        plane.remove();
        trail.remove();
      };
    }

    let frame = 0;
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const elapsed = (now - start) % (durationMs + PAUSE_AT_ARRIVAL_MS);
      place(Math.min(1, elapsed / durationMs));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      plane.remove();
      trail.remove();
    };
  }, [map, path, color, outline]);

  return null;
}
