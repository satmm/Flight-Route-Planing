import { createFlightController } from './http/controllers/flightController';
import { createSystemController } from './http/controllers/systemController';
import { cache as defaultCache, MemoryCache } from './lib/cache';
import { FlightPlanDatabaseProvider, GeneratedFlightPlanProvider } from './providers/flightPlanProvider';
import { AviationstackScheduleProvider } from './providers/flightScheduleProvider';
import { CompositeFlightTrackingProvider } from './providers/flightTrackingProvider';
import { LocalFuelProvider } from './providers/fuelProvider';
import { CompositeWeatherProvider } from './providers/weatherProvider';
import { AirportRepository } from './repositories/airportRepository';
import { FlightService } from './services/flightService';

/**
 * Composition root — the only place that knows concrete implementations.
 * Tests and alternative deployments can override any dependency.
 */
export function createContainer(overrides: Partial<{ cache: MemoryCache; airports: AirportRepository }> = {}) {
  const cache = overrides.cache ?? defaultCache;
  const airports = overrides.airports ?? new AirportRepository();
  const flightPlans = new FlightPlanDatabaseProvider(new GeneratedFlightPlanProvider(airports));

  const flightService = new FlightService(
    airports,
    flightPlans,
    new CompositeWeatherProvider(),
    new LocalFuelProvider(),
    new CompositeFlightTrackingProvider(),
    new AviationstackScheduleProvider(),
    cache,
  );

  return {
    cache,
    airports,
    flightService,
    flightController: createFlightController(flightService),
    systemController: createSystemController(cache, flightService),
  };
}

export type Container = ReturnType<typeof createContainer>;
