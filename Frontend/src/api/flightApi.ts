import { request } from './http';
import {
  ActiveFlightsResult,
  AircraftCatalog,
  Airport,
  FlightPlanSummary,
  FlightSchedule,
  LiveFlightDetail,
  LiveFlightProvider,
  ProvidersStatus,
  RouteIntelligence,
} from './types';

type Opts = { signal?: AbortSignal };

export const flightApi = {
  getProviders: (opts?: Opts) => request<ProvidersStatus>('/providers', opts),

  getAircraft: (opts?: Opts) => request<AircraftCatalog>('/aircraft', opts),

  searchAirports: (q: string, limit = 8, opts?: Opts) =>
    request<Airport[]>('/airports', { query: { q, limit }, ...opts }),

  searchFlightPlans: (fromICAO: string, toICAO: string, opts?: Opts) =>
    request<FlightPlanSummary[]>('/flightplans', { query: { fromICAO, toICAO, limit: 6 }, ...opts }),

  getRouteIntelligence: (id: string, aircraft: string, departIn: number, opts?: Opts) =>
    request<RouteIntelligence>(`/flightplans/${encodeURIComponent(id)}/intelligence`, { query: { aircraft, departIn }, timeoutMs: 30_000, ...opts }),

  getTraffic: (id: string, opts?: Opts) =>
    request<ActiveFlightsResult>(`/flightplans/${encodeURIComponent(id)}/traffic`, { query: { radiusKm: 150, limit: 60 }, ...opts }),

  getSchedule: (callsign: string, opts?: Opts) =>
    request<{ schedule: FlightSchedule | null }>(`/schedules/${encodeURIComponent(callsign)}`, opts),

  getLiveFlight: (provider: LiveFlightProvider, flightId: string, routeId?: string, opts?: Opts) =>
    request<LiveFlightDetail>(`/flights/${provider}/${encodeURIComponent(flightId)}`, { query: { routeId }, ...opts }),
};
