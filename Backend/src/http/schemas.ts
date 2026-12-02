import { z } from 'zod';
import { DEFAULT_AIRCRAFT } from '../domain/aircraft';

const icaoCode = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9]{3,4}$/, 'Expected a 3–4 character airport code')
  .transform((value) => value.toUpperCase());
const provider = z.enum(['opensky', 'adsbfi', 'adsblol', 'mock']);
const planId = z.string().trim().min(3).max(64);
const aircraft = z.string().trim().regex(/^[A-Za-z0-9]{2,6}$/).default(DEFAULT_AIRCRAFT);
const flightId = z.string().trim().regex(/^[A-Za-z0-9]{2,12}$/);

export const airportSearchSchema = z.object({
  query: z.object({
    q: z.string().trim().min(1).max(64),
    limit: z.coerce.number().int().min(1).max(20).default(8),
  }),
});

export const searchFlightPlansSchema = z.object({
  query: z.object({
    fromICAO: icaoCode,
    toICAO: icaoCode,
    limit: z.coerce.number().int().min(1).max(25).default(10),
  }),
});

export const createRouteSchema = z.object({
  body: z.object({ fromICAO: icaoCode, toICAO: icaoCode }),
});

export const flightPlanSchema = z.object({
  params: z.object({ id: planId }),
});

export const routeIntelligenceSchema = z.object({
  params: z.object({ id: planId }),
  query: z.object({
    aircraft,
    /** Planned departure, in whole hours from now. */
    departIn: z.coerce.number().int().min(0).max(24).default(0),
  }),
});

export const trafficSchema = z.object({
  params: z.object({ id: planId }),
  query: z.object({
    radiusKm: z.coerce.number().min(25).max(600).default(150),
    limit: z.coerce.number().int().min(1).max(100).default(40),
  }),
});

export const liveFlightSchema = z.object({
  params: z.object({ provider, flightId }),
  query: z.object({ routeId: planId.optional() }),
});

export const flightTrackSchema = z.object({
  params: z.object({ provider, flightId }),
});

export const fuelSchema = z.object({
  query: z.object({
    aircraft,
    distance: z.coerce.number().positive().max(20_000),
  }),
});

export const liveFlightStreamSchema = z.object({
  params: z.object({ provider, flightId }),
  query: z.object({
    routeId: planId.optional(),
    intervalMs: z.coerce.number().int().min(5000).max(30000).default(10000),
  }),
});

export const scheduleSchema = z.object({
  params: z.object({ callsign: z.string().trim().regex(/^[A-Za-z0-9]{3,8}$/) }),
});
