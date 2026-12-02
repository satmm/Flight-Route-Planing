/**
 * Runtime configuration. Everything defaults to same-origin so the app works
 * unchanged behind the Vite dev proxy and the production nginx proxy.
 */
function resolveWsBase(): string {
  if (import.meta.env.VITE_WS_BASE_URL) return import.meta.env.VITE_WS_BASE_URL.replace(/\/$/, '');
  const api = import.meta.env.VITE_API_BASE_URL;
  const origin = api && /^https?:/.test(api) ? new URL(api).origin : window.location.origin;
  return origin.replace(/^http/, 'ws');
}

/**
 * Serverless hosts (Vercel) cannot upgrade WebSockets: default to REST polling when
 * the API lives on one, unless VITE_LIVE_WS_ENABLED explicitly says otherwise.
 */
function resolveLiveWsEnabled(): boolean {
  const flag = import.meta.env.VITE_LIVE_WS_ENABLED;
  if (flag !== undefined) return flag === 'true';
  const api = import.meta.env.VITE_API_BASE_URL ?? '';
  const host = /^https?:/.test(api) ? new URL(api).hostname : window.location.hostname;
  return !host.endsWith('.vercel.app');
}

export const config = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, ''),
  wsBaseUrl: resolveWsBase(),
  liveWsEnabled: resolveLiveWsEnabled(),
  // Esri Canvas basemaps: keyless, muted styling designed for data overlays.
  // Each theme is a base layer plus a transparent label layer drawn on top.
  tiles: {
    dark: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    ],
    light: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
    maxZoom: 16,
  },
  polling: {
    trafficMs: 30_000,
    liveFlightMs: 10_000,
  },
} as const;
