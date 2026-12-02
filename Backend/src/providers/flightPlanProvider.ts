import axios, { AxiosInstance, isAxiosError } from 'axios';
import { env } from '../config/env';
import { FlightPlanDetail, FlightPlanSummary, RouteNode } from '../domain/types';
import { KM_PER_NM, interpolateRoute, round, routeDistanceKm } from '../lib/geo';
import { HttpError } from '../lib/httpError';
import { retry } from '../lib/retry';
import { logger } from '../config/logger';
import { metrics } from '../monitoring/metrics';
import { providerHealth } from '../monitoring/providerHealth';
import { AirportRepository } from '../repositories/airportRepository';

export interface FlightPlanProvider {
  search(fromICAO: string, toICAO: string, limit: number): Promise<FlightPlanSummary[]>;
  getById(id: string): Promise<FlightPlanDetail>;
}

/**
 * Flight Plan Database (https://flightplandatabase.com/dev/api). Used only when an
 * API key is configured; every failure degrades to the generated provider.
 */
export class FlightPlanDatabaseProvider implements FlightPlanProvider {
  private readonly client: AxiosInstance;

  constructor(private readonly fallback: GeneratedFlightPlanProvider) {
    this.client = axios.create({
      baseURL: env.FLIGHT_PLAN_DB_BASE_URL,
      timeout: 6000,
      // FPDB uses the API key as the HTTP Basic username with an empty password.
      auth: env.FLIGHT_PLAN_DB_API_KEY ? { username: env.FLIGHT_PLAN_DB_API_KEY, password: '' } : undefined,
    });
  }

  /** Configured and not currently disabled by a rejected key. */
  private get enabled(): boolean {
    return Boolean(env.FLIGHT_PLAN_DB_API_KEY) && providerHealth.isUsable('flightPlanDatabase');
  }

  /** 401/403 means the key is invalid or expired: stop calling for an hour, serve generated routes. */
  private recordFailure(error: unknown): void {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    if (status === 401 || status === 403) {
      providerHealth.disable('flightPlanDatabase', `HTTP ${status}: API key rejected`, new Date(Date.now() + 3_600_000));
    } else {
      providerHealth.degraded('flightPlanDatabase', isAxiosError(error) ? error.message : 'Request failed');
    }
  }

  async search(fromICAO: string, toICAO: string, limit: number): Promise<FlightPlanSummary[]> {
    if (!this.enabled) return this.fallback.search(fromICAO, toICAO, limit);

    try {
      const response = await retry(() =>
        this.client.get('/search/plans', { params: { fromICAO, toICAO, limit, sort: 'popularity' } }),
      );
      const plans: FpdbPlan[] = Array.isArray(response.data) ? response.data : [];
      metrics.recordProviderEvent('flightPlanDbSuccess');
      providerHealth.success('flightPlanDatabase');
      if (!plans.length) return this.fallback.search(fromICAO, toICAO, limit);
      return plans.slice(0, limit).map((plan) => toSummary(plan, fromICAO, toICAO));
    } catch (error) {
      this.recordFailure(error);
      logger.warn({ err: error, fromICAO, toICAO }, 'FlightPlanDB search failed, using generated routes');
      return this.fallback.search(fromICAO, toICAO, limit);
    }
  }

  async getById(id: string): Promise<FlightPlanDetail> {
    if (!this.enabled || !/^\d+$/.test(id)) return this.fallback.getById(id);

    try {
      const response = await retry(() => this.client.get<FpdbPlan>(`/plan/${id}`));
      metrics.recordProviderEvent('flightPlanDbSuccess');
      providerHealth.success('flightPlanDatabase');
      return toDetail(response.data);
    } catch (error) {
      if (!(error instanceof HttpError)) this.recordFailure(error);
      logger.warn({ err: error, id }, 'FlightPlanDB plan lookup failed');
      throw HttpError.notFound(`Flight plan ${id} is unavailable.`);
    }
  }
}

type GeneratedVariant = { suffix: string; variant: NonNullable<FlightPlanSummary['variant']>; offsetRatio: number; waypoints: number };

const GENERATED_VARIANTS: GeneratedVariant[] = [
  { suffix: '', variant: 'direct', offsetRatio: 0, waypoints: 4 },
  { suffix: 'eco', variant: 'economy', offsetRatio: 0.035, waypoints: 5 },
  { suffix: 'wx', variant: 'weather-avoidance', offsetRatio: -0.07, waypoints: 6 },
];

/** Great-circle routes generated from the bundled airport database. */
export class GeneratedFlightPlanProvider implements FlightPlanProvider {
  constructor(private readonly airports: AirportRepository) {}

  async search(fromICAO: string, toICAO: string, limit: number): Promise<FlightPlanSummary[]> {
    metrics.recordProviderEvent('generatedFallback');
    const plans = await Promise.all(GENERATED_VARIANTS.map((variant) => this.build(fromICAO, toICAO, variant)));
    return plans.slice(0, limit).map(({ route: _route, ...summary }) => summary);
  }

  async getById(id: string): Promise<FlightPlanDetail> {
    metrics.recordProviderEvent('generatedFallback');
    const match = id.toUpperCase().match(/^([A-Z0-9]{3,4})-([A-Z0-9]{3,4})(?:-(ECO|WX))?$/);
    if (!match) throw HttpError.notFound(`Flight plan ${id} was not found.`);
    const [, fromICAO, toICAO, suffix = ''] = match;
    const variant = GENERATED_VARIANTS.find((item) => item.suffix.toUpperCase() === suffix) ?? GENERATED_VARIANTS[0];
    return this.build(fromICAO, toICAO, variant);
  }

  private async build(fromICAO: string, toICAO: string, variant: GeneratedVariant): Promise<FlightPlanDetail> {
    const [from, to] = await Promise.all([this.airports.findByIcao(fromICAO), this.airports.findByIcao(toICAO)]);
    if (!from || !to) {
      const missing = [!from && fromICAO, !to && toICAO].filter(Boolean).join(', ');
      throw HttpError.notFound(`Unknown airport: ${missing}`);
    }
    if (from.icao === to.icao) {
      throw new HttpError(422, 'Departure and arrival must be different airports.');
    }

    const departure: RouteNode = { ident: from.icao, name: from.name, lat: from.latitude, lon: from.longitude, type: 'departure' };
    const arrival: RouteNode = { ident: to.icao, name: to.name, lat: to.latitude, lon: to.longitude, type: 'arrival' };
    const directKm = routeDistanceKm([departure, arrival]);
    const nodes = interpolateRoute(departure, arrival, variant.waypoints, directKm * variant.offsetRatio);

    return {
      id: [from.icao, to.icao, variant.suffix].filter(Boolean).join('-'),
      fromICAO: from.icao,
      toICAO: to.icao,
      fromName: from.name,
      toName: to.name,
      distance: round(routeDistanceKm(nodes), 1),
      waypoints: nodes.map((node) => node.ident).join(' '),
      waypointCount: nodes.length - 2,
      source: 'generated',
      variant: variant.variant,
      route: { nodes },
    };
  }
}

// ── FlightPlanDB response mapping ─────────────────────────────────────────

interface FpdbNode {
  ident?: string;
  name?: string;
  type?: string;
  lat?: number;
  lon?: number;
}

interface FpdbPlan {
  id: number | string;
  fromICAO?: string;
  toICAO?: string;
  fromName?: string;
  toName?: string;
  /** Nautical miles. */
  distance?: number;
  /** Waypoint count. */
  waypoints?: number;
  route?: { nodes?: FpdbNode[] };
}

function toSummary(plan: FpdbPlan, fromICAO: string, toICAO: string): FlightPlanSummary {
  const waypointCount = Number(plan.waypoints ?? 0);
  return {
    id: String(plan.id),
    fromICAO: String(plan.fromICAO ?? fromICAO),
    toICAO: String(plan.toICAO ?? toICAO),
    fromName: String(plan.fromName ?? fromICAO),
    toName: String(plan.toName ?? toICAO),
    distance: round(Number(plan.distance ?? 0) * KM_PER_NM, 1),
    waypoints: `${waypointCount} waypoints`,
    waypointCount,
    source: 'flightplandb',
  };
}

function toDetail(plan: FpdbPlan): FlightPlanDetail {
  const rawNodes = (plan.route?.nodes ?? []).filter(
    (node) => Number.isFinite(node.lat) && Number.isFinite(node.lon),
  );
  if (rawNodes.length < 2) throw HttpError.notFound(`Flight plan ${plan.id} has no usable route.`);

  const lastIndex = rawNodes.length - 1;
  const nodes: RouteNode[] = rawNodes.map((node, index) => ({
    ident: String(node.ident ?? `WPT${index}`),
    name: String(node.name ?? node.ident ?? ''),
    lat: Number(node.lat),
    lon: Number(node.lon),
    type: index === 0 ? 'departure' : index === lastIndex ? 'arrival' : 'waypoint',
  }));

  const summary = toSummary(plan, nodes[0].ident, nodes[lastIndex].ident);
  return {
    ...summary,
    distance: summary.distance || round(routeDistanceKm(nodes), 1),
    waypoints: nodes.map((node) => node.ident).join(' '),
    waypointCount: nodes.length - 2,
    route: { nodes },
  };
}
