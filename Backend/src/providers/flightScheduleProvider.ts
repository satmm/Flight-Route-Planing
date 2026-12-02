import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import axios, { AxiosInstance, isAxiosError } from 'axios';
import { env, features } from '../config/env';
import { logger } from '../config/logger';
import { FlightSchedule, ScheduleEndpoint } from '../domain/types';
import { providerHealth } from '../monitoring/providerHealth';

export interface FlightScheduleProvider {
  /** Scheduled flight for an ATC callsign (e.g. "IGO6231"), or null when unknown / unavailable. */
  lookupByCallsign(callsign: string): Promise<FlightSchedule | null>;
  usage(): { used: number; budget: number; month: string };
}

/** Error codes that mean "stop calling": the key or plan will not start working on its own. */
const FATAL_CODES = new Set(['invalid_access_key', 'missing_access_key', 'inactive_user', 'usage_limit_reached', 'function_access_restricted', 'https_access_restricted']);

const monthKey = (date = new Date()) => date.toISOString().slice(0, 7);
const startOfNextMonth = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
};

/**
 * Persists the monthly request count so restarts and redeploys don't silently blow
 * the free quota. Docker mounts a volume at AVIATIONSTACK_USAGE_FILE; locally it
 * falls back to the OS temp dir.
 */
class MonthlyBudget {
  private readonly file = env.AVIATIONSTACK_USAGE_FILE ?? path.join(os.tmpdir(), 'routeiq-aviationstack-usage.json');
  private state = { month: monthKey(), used: 0 };

  constructor(readonly limit: number) {
    try {
      const saved = JSON.parse(fs.readFileSync(this.file, 'utf8')) as { month: string; used: number };
      if (saved.month === monthKey()) this.state = saved;
    } catch {
      // first run or unreadable — start fresh
    }
  }

  tryConsume(): boolean {
    if (this.state.month !== monthKey()) this.state = { month: monthKey(), used: 0 };
    if (this.state.used >= this.limit) return false;
    this.state.used += 1;
    try {
      fs.writeFileSync(this.file, JSON.stringify(this.state));
    } catch {
      // best effort
    }
    return true;
  }

  snapshot() {
    return { used: this.state.used, budget: this.limit, month: this.state.month };
  }
}

/**
 * aviationstack (https://aviationstack.com/documentation) — airline, origin,
 * destination, scheduled/estimated times and status for a flight.
 * Called only when a user selects an aircraft; results are cached by the service.
 */
export class AviationstackScheduleProvider implements FlightScheduleProvider {
  private readonly client: AxiosInstance;
  private readonly budget = new MonthlyBudget(env.AVIATIONSTACK_MONTHLY_BUDGET);

  constructor() {
    this.client = axios.create({ baseURL: env.AVIATIONSTACK_BASE_URL, timeout: 8000 });
  }

  usage() {
    return this.budget.snapshot();
  }

  async lookupByCallsign(callsign: string): Promise<FlightSchedule | null> {
    if (!features.flightSchedules || !providerHealth.isUsable('aviationstack')) return null;
    // Only "airline code + digits" callsigns (IGO6231) map to schedules; ATC-style ones (AXB65L) never match, so skip them and save quota.
    if (!/^[A-Z]{3}\d{1,4}$/.test(callsign)) return null;
    if (!this.budget.tryConsume()) {
      providerHealth.disable('aviationstack', `Monthly budget of ${this.budget.limit} requests used`, startOfNextMonth());
      return null;
    }

    try {
      const response = await this.client.get('/flights', {
        params: { access_key: env.AVIATIONSTACK_API_KEY, flight_icao: callsign, limit: 10 },
      });
      const apiError = response.data?.error;
      if (apiError) return this.handleApiError(apiError.code, apiError.message);

      providerHealth.success('aviationstack');
      const flights: AviationstackFlight[] = Array.isArray(response.data?.data) ? response.data.data : [];
      return pickMostRelevant(flights.map(toSchedule));
    } catch (error) {
      const apiError = isAxiosError(error) ? error.response?.data?.error : undefined;
      if (apiError) return this.handleApiError(apiError.code, apiError.message);
      providerHealth.degraded('aviationstack', isAxiosError(error) ? error.message : 'Request failed');
      return null;
    }
  }

  private handleApiError(code: string, message: string): null {
    if (FATAL_CODES.has(code)) {
      // Quota resets monthly; a bad key needs a human — re-check hourly in case it was fixed.
      const retryAfter = code === 'usage_limit_reached' ? startOfNextMonth() : new Date(Date.now() + 3_600_000);
      providerHealth.disable('aviationstack', `${code}: ${message}`, retryAfter);
    } else {
      providerHealth.degraded('aviationstack', `${code}: ${message}`);
      logger.warn({ code, message }, 'aviationstack request failed');
    }
    return null;
  }
}

// ── Mapping ───────────────────────────────────────────────────────────────

interface AviationstackEndpoint {
  airport?: string | null;
  timezone?: string | null;
  iata?: string | null;
  icao?: string | null;
  terminal?: string | null;
  gate?: string | null;
  delay?: number | null;
  scheduled?: string | null;
  estimated?: string | null;
  actual?: string | null;
}

interface AviationstackFlight {
  flight_date?: string;
  flight_status?: string;
  departure?: AviationstackEndpoint;
  arrival?: AviationstackEndpoint;
  airline?: { name?: string | null; iata?: string | null; icao?: string | null };
  flight?: { iata?: string | null; icao?: string | null; number?: string | null };
}

/**
 * aviationstack returns local airport wall-clock times labelled "+00:00".
 * Re-interpret the wall clock in the airport's IANA zone to get real UTC.
 */
export function localWallTimeToUtc(value: string | null | undefined, timeZone: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const wall = value.slice(0, 19); // YYYY-MM-DDTHH:mm:ss
  const asUtc = Date.parse(`${wall}Z`);
  if (Number.isNaN(asUtc)) return undefined;
  if (!timeZone) return new Date(asUtc).toISOString();
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
        .formatToParts(new Date(asUtc))
        .map((part) => [part.type, part.value]),
    );
    const zoned = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
    const offset = zoned - asUtc;
    return new Date(asUtc - offset).toISOString();
  } catch {
    return new Date(asUtc).toISOString();
  }
}

function toEndpoint(raw: AviationstackEndpoint | undefined): ScheduleEndpoint {
  const tz = raw?.timezone;
  return {
    airport: raw?.airport ?? undefined,
    iata: raw?.iata ?? undefined,
    icao: raw?.icao ?? undefined,
    terminal: raw?.terminal ?? undefined,
    gate: raw?.gate ?? undefined,
    delayMinutes: raw?.delay ?? undefined,
    scheduledUtc: localWallTimeToUtc(raw?.scheduled, tz),
    estimatedUtc: localWallTimeToUtc(raw?.estimated, tz),
    actualUtc: localWallTimeToUtc(raw?.actual, tz),
  };
}

function toSchedule(raw: AviationstackFlight): FlightSchedule {
  return {
    flightIata: raw.flight?.iata ?? undefined,
    flightIcao: raw.flight?.icao ?? undefined,
    airline: raw.airline?.name ?? undefined,
    status: (raw.flight_status as FlightSchedule['status']) ?? 'unknown',
    departure: toEndpoint(raw.departure),
    arrival: toEndpoint(raw.arrival),
    source: 'aviationstack',
  };
}

/** A callsign maps to several legs/days: prefer the airborne one, else the leg scheduled closest to now. */
function pickMostRelevant(schedules: FlightSchedule[]): FlightSchedule | null {
  if (!schedules.length) return null;
  const active = schedules.find((schedule) => schedule.status === 'active');
  if (active) return active;
  const now = Date.now();
  const distance = (schedule: FlightSchedule) => Math.abs(Date.parse(schedule.departure.scheduledUtc ?? '') - now) || Number.POSITIVE_INFINITY;
  return [...schedules].sort((a, b) => distance(a) - distance(b))[0];
}
