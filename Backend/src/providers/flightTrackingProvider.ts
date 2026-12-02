import axios, { AxiosInstance } from "axios";
import { env } from "../config/env";
import { logger } from "../config/logger";
import { metrics } from "../monitoring/metrics";
import {
  ActiveFlightsResult,
  FlightTrackResult,
  LiveFlight,
  LiveFlightDetail,
  LiveFlightProvider,
  RouteContext,
  RouteNode,
} from "../domain/types";
import { HttpError } from "../lib/httpError";
import { OpenSkyTokenProvider } from "./openSkyAuth";

export interface FlightTrackingProvider {
  getFlightsNearRoute(
    nodes: RouteNode[],
    radiusKm: number,
    limit: number,
  ): Promise<ActiveFlightsResult>;
  getFlight(
    provider: LiveFlightProvider,
    flightId: string,
    routeContext?: RouteContext,
  ): Promise<LiveFlightDetail>;
  getTrack(
    provider: LiveFlightProvider,
    flightId: string,
  ): Promise<FlightTrackResult>;
}

/** Per-source time limit. Sources run in parallel, so this is also the worst-case latency. */
const SOURCE_TIMEOUT_MS = 5000;
const USER_AGENT = "RouteIQ/2.0 (flight planning)";

type TrafficSource = "opensky" | "adsbfi" | "adsblol";

/**
 * Live traffic from three free ADS-B networks queried in parallel with a hard
 * per-source timeout and no retries: one slow or blocking network (common from
 * cloud IP ranges) can no longer stall the response. The richest answer wins.
 */
export class CompositeFlightTrackingProvider implements FlightTrackingProvider {
  private readonly openSkyClient: AxiosInstance;
  private readonly adsbLolClient: AxiosInstance;
  private readonly adsbFiClient: AxiosInstance;
  private readonly emptyFallbackProvider = new EmptyFlightTrackingFallbackProvider();

  constructor(private readonly openSkyAuth = new OpenSkyTokenProvider()) {
    const common = { timeout: SOURCE_TIMEOUT_MS, headers: { "User-Agent": USER_AGENT } };
    this.openSkyClient = axios.create({ baseURL: env.OPENSKY_BASE_URL, ...common });
    this.openSkyClient.interceptors.request.use(async (config) => {
      const token = await this.openSkyAuth.getToken();
      if (token) config.headers.Authorization = `Bearer ${token}`;
      return config;
    });
    this.adsbLolClient = axios.create({ baseURL: env.ADSB_LOL_BASE_URL, ...common });
    this.adsbFiClient = axios.create({ baseURL: env.ADSB_FI_BASE_URL, ...common });
  }

  async getFlightsNearRoute(nodes: RouteNode[], radiusKm: number, limit: number): Promise<ActiveFlightsResult> {
    if (env.FLIGHT_TRACKING_MODE === "mock") {
      return this.emptyFallbackProvider.getFlightsNearRoute(nodes, radiusKm, limit);
    }

    const sources: [TrafficSource, () => Promise<LiveFlight[]>][] = [
      ["opensky", () => this.fetchOpenSky(nodes, radiusKm)],
      ["adsbfi", () => this.fetchReadsb(this.adsbFiClient, "adsbfi", nodes, radiusKm, (lat, lon, nm) => `/v2/lat/${lat}/lon/${lon}/dist/${nm}`)],
      ["adsblol", () => this.fetchReadsb(this.adsbLolClient, "adsblol", nodes, radiusKm, (lat, lon, nm) => `/v2/point/${lat}/${lon}/${nm}`)],
    ];

    const settled = await Promise.allSettled(sources.map(([, fetch]) => fetch()));
    const outcomes = settled.map((result, index) => ({
      source: sources[index][0],
      flights: result.status === "fulfilled" ? result.value : [],
      error: result.status === "rejected" ? describeError(result.reason) : undefined,
    }));

    const failures = outcomes.filter((outcome) => outcome.error);
    if (failures.length) {
      logger.warn({ failures: failures.map(({ source, error }) => ({ source, error })) }, "Traffic sources failed");
    }

    // Prefer the source that sees the most aircraft; ties keep the order above.
    const best = outcomes.reduce((top, outcome) => (outcome.flights.length > top.flights.length ? outcome : top));
    if (!best.flights.length) return this.emptyFallbackProvider.getFlightsNearRoute(nodes, radiusKm, limit);

    metrics.recordProviderEvent(best.source === "opensky" ? "openSkySuccess" : "adsbLolSuccess");
    return { flights: best.flights.slice(0, limit), source: best.source, generatedAt: new Date().toISOString(), demo: false };
  }

  async getFlight(provider: LiveFlightProvider, flightId: string, routeContext?: RouteContext): Promise<LiveFlightDetail> {
    if (provider === "mock" || env.FLIGHT_TRACKING_MODE === "mock") {
      return this.emptyFallbackProvider.getFlight("mock", flightId, routeContext);
    }

    const flight =
      provider === "opensky"
        ? await this.getOpenSkyFlight(flightId)
        : await this.getReadsbFlight(provider === "adsbfi" ? this.adsbFiClient : this.adsbLolClient, provider, flightId);

    if (!flight) throw new HttpError(404, `Live flight ${flightId} was not found from ${provider}.`);
    return { flight, routeContext, generatedAt: new Date().toISOString() };
  }

  async getTrack(provider: LiveFlightProvider, flightId: string): Promise<FlightTrackResult> {
    if (provider === "mock" || env.FLIGHT_TRACKING_MODE === "mock") {
      return this.emptyFallbackProvider.getTrack("mock", flightId);
    }
    if (provider !== "adsblol") return unavailableTrack(provider, flightId);

    try {
      const response = await this.adsbLolClient.get(`/v2/trace/${flightId}`);
      const points = Array.isArray(response.data?.trace)
        ? response.data.trace
            .map((item: unknown[]) => ({
              latitude: Number(item[1]),
              longitude: Number(item[2]),
              altitudeMeters: typeof item[3] === "number" ? item[3] * 0.3048 : undefined,
              timestamp: new Date(Date.now() - Number(item[0] ?? 0) * 1000).toISOString(),
            }))
            .filter((point: { latitude: number; longitude: number }) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude))
        : [];
      return { provider, flightId, points, available: points.length > 0, message: points.length ? undefined : "Historical track unavailable from provider." };
    } catch {
      return unavailableTrack(provider, flightId);
    }
  }

  private async fetchOpenSky(nodes: RouteNode[], radiusKm: number): Promise<LiveFlight[]> {
    const bounds = routeBounds(nodes, radiusKm);
    const response = await this.openSkyClient.get("/states/all", {
      params: { lamin: bounds.minLat, lamax: bounds.maxLat, lomin: bounds.minLon, lomax: bounds.maxLon },
    });
    const states: unknown[][] = Array.isArray(response.data?.states) ? response.data.states : [];
    return states.map(mapOpenSkyState).filter((flight): flight is LiveFlight => Boolean(flight));
  }

  /** ADSB.lol and adsb.fi both serve the readsb "v2" JSON format; only the URL shape differs. */
  private async fetchReadsb(
    client: AxiosInstance,
    provider: "adsbfi" | "adsblol",
    nodes: RouteNode[],
    radiusKm: number,
    pathFor: (lat: number, lon: number, radiusNm: number) => string,
  ): Promise<LiveFlight[]> {
    const midpoint = nodes[Math.floor(nodes.length / 2)] ?? nodes[0];
    const radiusNm = Math.min(Math.max(Math.round(radiusKm * 0.539957), 25), 250);
    const response = await client.get(pathFor(Number(midpoint.lat.toFixed(4)), Number(midpoint.lon.toFixed(4)), radiusNm));
    const aircraft: Record<string, unknown>[] = response.data?.ac ?? response.data?.aircraft ?? [];
    return aircraft.map((item) => mapReadsbAircraft(item, provider)).filter((flight): flight is LiveFlight => Boolean(flight));
  }

  private async getOpenSkyFlight(flightId: string): Promise<LiveFlight | undefined> {
    try {
      const response = await this.openSkyClient.get("/states/all", { params: { icao24: flightId } });
      const state = Array.isArray(response.data?.states) ? response.data.states[0] : undefined;
      return Array.isArray(state) ? mapOpenSkyState(state) : undefined;
    } catch {
      return undefined;
    }
  }

  private async getReadsbFlight(client: AxiosInstance, provider: "adsbfi" | "adsblol", flightId: string): Promise<LiveFlight | undefined> {
    try {
      const response = await client.get(`/v2/hex/${flightId}`);
      const aircraft = (response.data?.ac ?? response.data?.aircraft ?? [])[0];
      return aircraft ? mapReadsbAircraft(aircraft, provider) : undefined;
    } catch {
      return undefined;
    }
  }
}

function describeError(reason: unknown): string {
  if (axios.isAxiosError(reason)) {
    return reason.response ? `HTTP ${reason.response.status}` : reason.code === "ECONNABORTED" ? `timeout after ${SOURCE_TIMEOUT_MS} ms` : reason.code ?? reason.message;
  }
  return reason instanceof Error ? reason.message : String(reason);
}

export class EmptyFlightTrackingFallbackProvider implements FlightTrackingProvider {
  async getFlightsNearRoute(
    _nodes: RouteNode[],
    _radiusKm: number,
    _limit: number,
  ): Promise<ActiveFlightsResult> {
    metrics.recordProviderEvent("flightTrackingMockFallback");

    return {
      flights: [],
      source: "mock",
      generatedAt: new Date().toISOString(),
      demo: true,
    };
  }

  async getFlight(
    _provider: LiveFlightProvider,
    flightId: string,
    routeContext?: RouteContext,
  ): Promise<LiveFlightDetail> {
    metrics.recordProviderEvent("flightTrackingMockFallback");
    throw new HttpError(
      404,
      `No demo flight data is configured for ${flightId}.`,
      { routeContext },
    );
  }

  async getTrack(
    provider: LiveFlightProvider,
    flightId: string,
  ): Promise<FlightTrackResult> {
    return unavailableTrack(provider, flightId);
  }
}

function routeBounds(nodes: RouteNode[], radiusKm: number) {
  const latitudes = nodes.map((node) => node.lat);
  const longitudes = nodes.map((node) => node.lon);
  const padding = Math.min(Math.max(radiusKm / 111, 0.5), 5);
  return {
    minLat: Math.min(...latitudes) - padding,
    maxLat: Math.max(...latitudes) + padding,
    minLon: Math.min(...longitudes) - padding,
    maxLon: Math.max(...longitudes) + padding,
  };
}

function mapOpenSkyState(state: unknown[]): LiveFlight | undefined {
  const [
    icao24,
    callsign,
    originCountry,
    _timePosition,
    lastContact,
    longitude,
    latitude,
    baroAltitude,
    onGround,
    velocityMps,
    heading,
    verticalRate,
    _sensors,
    geoAltitude,
    squawk,
  ] = state;
  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    typeof icao24 !== "string"
  )
    return undefined;
  return {
    id: icao24,
    provider: "opensky",
    callsign:
      typeof callsign === "string" ? callsign.trim() || undefined : undefined,
    icao24,
    originCountry:
      typeof originCountry === "string" ? originCountry : undefined,
    latitude,
    longitude,
    altitudeMeters: typeof baroAltitude === "number" ? baroAltitude : undefined,
    geoAltitudeMeters:
      typeof geoAltitude === "number" ? geoAltitude : undefined,
    speedKnots:
      typeof velocityMps === "number" ? velocityMps * 1.94384 : undefined,
    headingDegrees: typeof heading === "number" ? heading : undefined,
    verticalRate: typeof verticalRate === "number" ? verticalRate : undefined,
    squawk: typeof squawk === "string" ? squawk : undefined,
    onGround: Boolean(onGround),
    lastSeen:
      typeof lastContact === "number"
        ? new Date(lastContact * 1000).toISOString()
        : new Date().toISOString(),
    sourceUpdatedAt: new Date().toISOString(),
    demo: false,
  };
}

function mapReadsbAircraft(
  aircraft: Record<string, unknown>,
  provider: "adsbfi" | "adsblol",
): LiveFlight | undefined {
  const latitude = Number(aircraft.lat);
  const longitude = Number(aircraft.lon);
  const id = String(aircraft.hex ?? "");
  if (!id || !Number.isFinite(latitude) || !Number.isFinite(longitude))
    return undefined;

  return {
    id,
    provider,
    callsign:
      typeof aircraft.flight === "string"
        ? aircraft.flight.trim() || undefined
        : undefined,
    icao24: id,
    registration: typeof aircraft.r === "string" ? aircraft.r : undefined,
    aircraftType: typeof aircraft.t === "string" ? aircraft.t : undefined,
    operator: typeof aircraft.op === "string" ? aircraft.op : undefined,
    originCountry:
      typeof aircraft.country === "string" ? aircraft.country : undefined,
    latitude,
    longitude,
    altitudeMeters:
      typeof aircraft.alt_baro === "number"
        ? aircraft.alt_baro * 0.3048
        : undefined,
    geoAltitudeMeters:
      typeof aircraft.alt_geom === "number"
        ? aircraft.alt_geom * 0.3048
        : undefined,
    speedKnots: typeof aircraft.gs === "number" ? aircraft.gs : undefined,
    headingDegrees:
      typeof aircraft.track === "number" ? aircraft.track : undefined,
    verticalRate:
      typeof aircraft.baro_rate === "number"
        ? aircraft.baro_rate * 0.00508
        : undefined,
    squawk: typeof aircraft.squawk === "string" ? aircraft.squawk : undefined,
    onGround: aircraft.alt_baro === "ground",
    lastSeen: new Date(
      Date.now() - Number(aircraft.seen ?? 0) * 1000,
    ).toISOString(),
    sourceUpdatedAt: new Date().toISOString(),
    demo: false,
  };
}

function unavailableTrack(
  provider: LiveFlightProvider,
  flightId: string,
): FlightTrackResult {
  return {
    provider,
    flightId,
    points: [],
    available: false,
    message: "Historical track unavailable from this provider.",
  };
}
