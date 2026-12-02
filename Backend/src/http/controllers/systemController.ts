import { env, features } from '../../config/env';
import { MemoryCache } from '../../lib/cache';
import { metrics } from '../../monitoring/metrics';
import { providerHealth } from '../../monitoring/providerHealth';
import { FlightService } from '../../services/flightService';
import { endpoint } from '../endpoint';

export function createSystemController(cache: MemoryCache, flights: FlightService) {
  return {
    health: endpoint(() => ({
      status: 'ok',
      service: 'flight-navigation-api',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    })),

    /**
     * Live status of every data source. `state` reflects what is happening at runtime
     * (a configured key that has expired shows as `disabled`, with the fallback in use).
     */
    providers: endpoint(() => ({
      flightPlans: {
        provider: 'flightplandb',
        configured: features.flightPlanDatabase,
        ...providerHealth.get('flightPlanDatabase', features.flightPlanDatabase),
        requiresKey: 'FLIGHT_PLAN_DB_API_KEY',
        fallback: 'Great-circle routes generated from the bundled airport database',
      },
      traffic: {
        provider: env.FLIGHT_TRACKING_MODE === 'mock' ? 'disabled' : 'opensky+adsbfi+adsblol',
        configured: features.openSkyAuthenticated,
        ...providerHealth.get('openSkyAuth', features.openSkyAuthenticated),
        requiresKey: 'OPENSKY_CLIENT_ID / OPENSKY_CLIENT_SECRET (optional)',
        fallback: 'Anonymous OpenSky, adsb.fi and ADSB.lol in parallel',
      },
      schedules: {
        provider: 'aviationstack',
        configured: features.flightSchedules,
        ...providerHealth.get('aviationstack', features.flightSchedules),
        requiresKey: 'AVIATIONSTACK_API_KEY',
        fallback: 'Schedule details hidden; live position still shown',
        usage: features.flightSchedules ? flights.scheduleUsage() : undefined,
      },
      weather: { provider: 'aviationweather.gov+open-meteo', configured: true, state: 'ok', fallback: 'Deterministic synthetic weather' },
      airports: { provider: 'bundled-csv', configured: true, state: 'ok' },
      fuel: { provider: 'local-estimator', configured: true, state: 'ok' },
      daylight: { provider: 'local-solar-model', configured: true, state: 'ok' },
    })),

    metrics: endpoint(() => metrics.snapshot(cache.size())),
  };
}
