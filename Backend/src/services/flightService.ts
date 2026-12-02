import { env } from '../config/env';
import { AIRCRAFT_CATALOG, DEFAULT_AIRCRAFT } from '../domain/aircraft';
import { computeNodeEtas } from '../domain/eta';
import { assessRoute } from '../domain/flightRules';
import { LiveFlightDetail, LiveFlightProvider, RouteIntelligence } from '../domain/types';
import { MemoryCache } from '../lib/cache';
import { routeContextForPoint } from '../lib/geo';
import { HttpError } from '../lib/httpError';
import { computeSunWindow, isNight } from '../lib/solar';
import { FlightPlanProvider } from '../providers/flightPlanProvider';
import { FlightScheduleProvider } from '../providers/flightScheduleProvider';
import { FlightTrackingProvider } from '../providers/flightTrackingProvider';
import { FuelProvider } from '../providers/fuelProvider';
import { WeatherProvider } from '../providers/weatherProvider';
import { AirportRepository } from '../repositories/airportRepository';

/** Seconds. Traffic moves, so its cache is short; plans and weather are slower-changing. */
const LIVE_TTL = 15;
const WEATHER_TTL = 120;

/**
 * Application service: orchestrates providers and applies domain rules.
 * Transport-agnostic — used by both the REST controllers and the WebSocket streams.
 */
export class FlightService {
  constructor(
    private readonly airports: AirportRepository,
    private readonly flightPlans: FlightPlanProvider,
    private readonly weather: WeatherProvider,
    private readonly fuel: FuelProvider,
    private readonly tracking: FlightTrackingProvider,
    private readonly schedules: FlightScheduleProvider,
    private readonly cache: MemoryCache,
  ) {}

  /**
   * Schedule lookup for a selected aircraft. Cached for 6 h (misses for 1 h) because
   * the upstream plan is quota-limited; returns null whenever the provider is unavailable.
   */
  async getSchedule(callsign: string) {
    const key = `schedule:${callsign.toUpperCase()}`;
    const cached = this.cache.get<{ value: Awaited<ReturnType<FlightScheduleProvider['lookupByCallsign']>> }>(key);
    if (cached) return { schedule: cached.value };
    const value = await this.schedules.lookupByCallsign(callsign.toUpperCase());
    this.cache.set(key, { value }, value ? 6 * 3600 : 3600);
    return { schedule: value };
  }

  scheduleUsage() {
    return this.schedules.usage();
  }

  listAircraft() {
    return { default: DEFAULT_AIRCRAFT, aircraft: AIRCRAFT_CATALOG };
  }

  searchAirports(q: string, limit: number) {
    const key = `airports:${q.toLowerCase()}:${limit}`;
    return this.cache.wrap(key, env.CACHE_TTL_SECONDS, () => this.airports.search(q, limit));
  }

  searchFlightPlans(fromICAO: string, toICAO: string, limit: number) {
    return this.cache.wrap(`plans:${fromICAO}:${toICAO}:${limit}`, env.CACHE_TTL_SECONDS, () =>
      this.flightPlans.search(fromICAO, toICAO, limit),
    );
  }

  async createRoute(fromICAO: string, toICAO: string) {
    const [best] = await this.searchFlightPlans(fromICAO, toICAO, 1);
    if (!best) throw HttpError.notFound(`No route available from ${fromICAO} to ${toICAO}.`);
    return this.getFlightPlan(best.id);
  }

  getFlightPlan(id: string) {
    return this.cache.wrap(`plan:${id}`, env.CACHE_TTL_SECONDS, () => this.flightPlans.getById(id));
  }

  getFuelEstimate(aircraft: string, distanceKm: number) {
    return this.cache.wrap(`fuel:${aircraft}:${distanceKm}`, env.CACHE_TTL_SECONDS, () =>
      this.fuel.estimate(aircraft, distanceKm),
    );
  }

  getActiveFlightsNearRoute(id: string, radiusKm: number, limit: number) {
    return this.cache.wrap(`active-flights:${id}:${radiusKm}:${limit}`, LIVE_TTL, async () => {
      const plan = await this.getFlightPlan(id);
      return this.tracking.getFlightsNearRoute(plan.route.nodes, radiusKm, limit);
    });
  }

  async getLiveFlight(provider: LiveFlightProvider, flightId: string, routeId?: string): Promise<LiveFlightDetail> {
    const [latest, plan] = await Promise.all([
      this.cache.wrap(`live:${provider}:${flightId}`, 5, () => this.tracking.getFlight(provider, flightId)),
      routeId ? this.getFlightPlan(routeId) : Promise.resolve(undefined),
    ]);
    if (!plan) return latest;

    return {
      ...latest,
      routeContext: routeContextForPoint(plan.route.nodes, {
        latitude: latest.flight.latitude,
        longitude: latest.flight.longitude,
      }),
    };
  }

  getFlightTrack(provider: LiveFlightProvider, flightId: string) {
    return this.cache.wrap(`track:${provider}:${flightId}`, 30, () => this.tracking.getTrack(provider, flightId));
  }

  /**
   * @param departInHours planned off-blocks time relative to now; drives the
   *   per-waypoint ETAs and therefore which forecast hour is shown for each point.
   */
  getRouteIntelligence(id: string, aircraft: string, departInHours = 0): Promise<RouteIntelligence> {
    const aircraftCode = aircraft.toUpperCase();
    return this.cache.wrap(`intel:${id}:${aircraftCode}:${departInHours}`, WEATHER_TTL, async () => {
      const flight = await this.getFlightPlan(id);
      const nodes = flight.route.nodes;
      const fuel = await this.getFuelEstimate(aircraftCode, flight.distance);

      const offBlocks = new Date(Date.now() + departInHours * 3_600_000);
      const etas = computeNodeEtas(nodes, fuel.estimatedTimeMinutes, offBlocks);
      const weather = await this.weather.getRouteWeather(nodes, etas);

      // Daylight is evaluated at the departure airport at off-blocks time — where night-ops rules bite.
      const departure = nodes[0];
      const sunriseSunsetWindow = departure ? computeSunWindow(departure.lat, departure.lon, offBlocks) : null;
      const isNightOperation = isNight(sunriseSunsetWindow, offBlocks);
      const assessment = assessRoute(weather, isNightOperation);

      return {
        flight,
        aircraft: fuel.aircraft,
        weather,
        fuel,
        departureUtc: offBlocks.toISOString(),
        arrivalUtc: (etas[etas.length - 1] ?? offBlocks).toISOString(),
        routeWeight: assessment.routeWeight,
        riskLevel: assessment.riskLevel,
        pilotDecision: assessment.pilotDecision,
        decisionReasons: assessment.reasons,
        isNightOperation,
        sunriseSunsetWindow,
        generatedAt: new Date().toISOString(),
      };
    });
  }
}
