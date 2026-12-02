import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

/** Treat blank values (`KEY=`) in .env files as "not set". */
const optionalString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:4173'),

  // Optional credentials — every provider has a keyless fallback.
  FLIGHT_PLAN_DB_API_KEY: optionalString,
  OPENSKY_CLIENT_ID: optionalString,
  OPENSKY_CLIENT_SECRET: optionalString,
  AVIATIONSTACK_API_KEY: optionalString,
  AVIATIONSTACK_MONTHLY_BUDGET: z.coerce.number().int().min(0).default(90),
  /** Where the monthly request counter is persisted (a Docker volume in production). */
  AVIATIONSTACK_USAGE_FILE: optionalString,

  FLIGHT_PLAN_DB_BASE_URL: z.string().url().default('https://api.flightplandatabase.com'),
  AVIATION_WEATHER_BASE_URL: z.string().url().default('https://aviationweather.gov/api/data'),
  OPEN_METEO_BASE_URL: z.string().url().default('https://api.open-meteo.com/v1'),
  OPENSKY_BASE_URL: z.string().url().default('https://opensky-network.org/api'),
  OPENSKY_AUTH_URL: z
    .string()
    .url()
    .default('https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token'),
  ADSB_LOL_BASE_URL: z.string().url().default('https://api.adsb.lol'),
  AVIATIONSTACK_BASE_URL: z.string().url().default('https://api.aviationstack.com/v1'),
  FLIGHT_TRACKING_MODE: z.enum(['auto', 'mock']).default('auto'),

  AIRPORT_CSV_PATH: optionalString,
  CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  // Fail fast with a readable message instead of a stack trace deep inside a provider.
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

/**
 * Backend/data/airports.csv, resolved for every runtime: src/ under tsx, dist/ when
 * compiled, and the Vercel function bundle (cwd = project root, data/ included).
 */
export const airportCsvPath =
  env.AIRPORT_CSV_PATH ??
  [path.resolve(__dirname, '../../data/airports.csv'), path.resolve(process.cwd(), 'data/airports.csv')].find((candidate) =>
    fs.existsSync(candidate),
  ) ??
  path.resolve(process.cwd(), 'data/airports.csv');

export const features = {
  flightPlanDatabase: Boolean(env.FLIGHT_PLAN_DB_API_KEY),
  openSkyAuthenticated: Boolean(env.OPENSKY_CLIENT_ID && env.OPENSKY_CLIENT_SECRET),
  flightSchedules: Boolean(env.AVIATIONSTACK_API_KEY),
} as const;
