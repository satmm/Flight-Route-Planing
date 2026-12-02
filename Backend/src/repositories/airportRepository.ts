import fs from 'node:fs/promises';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { Airport } from '../domain/types';

interface IndexedAirport {
  airport: Airport;
  haystack: string;
}

/** [countryCode, regionName, iata, icao, name, latitude, longitude] */
type AirportRow = [string, string, string, string, string, number, number];

/**
 * Read-only airport store (~7.8k airports), served from memory with an ICAO index.
 *
 * Default source is data/airports.json loaded with a static `require`, so every
 * bundler (Vercel's function tracer included) packages it — no runtime file paths.
 * AIRPORT_CSV_PATH can point at a custom CSV instead.
 */
export class AirportRepository {
  private loading?: Promise<void>;
  private byIcao = new Map<string, Airport>();
  private indexed: IndexedAirport[] = [];

  constructor(private readonly csvPath = env.AIRPORT_CSV_PATH) {}

  /** Eagerly load at boot so the first user request is fast and a bad path fails loudly. */
  async warmUp(): Promise<number> {
    await this.ensureLoaded();
    return this.indexed.length;
  }

  async search(query: string, limit = 8): Promise<Airport[]> {
    await this.ensureLoaded();
    const q = query.trim().toLowerCase();
    if (!q) return [];

    return this.indexed
      .map((entry) => ({ entry, score: scoreMatch(entry, q) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.entry.airport.name.localeCompare(b.entry.airport.name))
      .slice(0, limit)
      .map((item) => item.entry.airport);
  }

  async findByIcao(icao: string): Promise<Airport | undefined> {
    await this.ensureLoaded();
    return this.byIcao.get(icao.trim().toUpperCase());
  }

  private ensureLoaded(): Promise<void> {
    this.loading ??= this.load().catch((error) => {
      this.loading = undefined; // allow a retry on the next request
      throw error;
    });
    return this.loading;
  }

  private async load(): Promise<void> {
    const rows = this.csvPath ? await readCsvRowsOrFallback(this.csvPath) : bundledRows();
    const airports = rows
      .map(([countryCode, regionName, iata, icao, name, latitude, longitude]): Airport => ({
        countryCode,
        regionName,
        iata: iata || undefined,
        icao: icao.toUpperCase(),
        name,
        latitude: Number(latitude),
        longitude: Number(longitude),
      }))
      .filter((airport) => airport.icao && Number.isFinite(airport.latitude) && Number.isFinite(airport.longitude));

    this.byIcao = new Map(airports.map((airport) => [airport.icao, airport]));
    this.indexed = airports.map((airport) => ({
      airport,
      haystack: [airport.name, airport.regionName, airport.countryCode].join(' ').toLowerCase(),
    }));
    logger.info({ count: airports.length, source: this.csvPath ?? 'bundled' }, 'Airport database loaded');
  }
}

function bundledRows(): AirportRow[] {
  // Static path on purpose: lets bundlers inline the file. Resolves to Backend/data from src/ and dist/.
  return require('../../data/airports.json') as AirportRow[];
}

/**
 * A misconfigured override (e.g. a stale AIRPORT_CSV_PATH left in a hosting
 * dashboard) must not take the whole API down: warn loudly and use the bundled data.
 */
async function readCsvRowsOrFallback(csvPath: string): Promise<AirportRow[]> {
  try {
    return await readCsvRows(csvPath);
  } catch (error) {
    logger.warn({ err: error, csvPath }, 'AIRPORT_CSV_PATH is unreadable — falling back to bundled airport data');
    return bundledRows();
  }
}

async function readCsvRows(csvPath: string): Promise<AirportRow[]> {
  const raw = await fs.readFile(csvPath, 'utf8');
  const [, ...lines] = raw.split(/\r?\n/).filter(Boolean);
  return lines.map((line) => {
    const [countryCode, regionName, iata, icao, name, latitude, longitude] = parseCsvLine(line);
    return [countryCode, regionName, iata, icao, name, Number(latitude), Number(longitude)];
  });
}

function scoreMatch({ airport, haystack }: IndexedAirport, q: string): number {
  const icao = airport.icao.toLowerCase();
  const iata = airport.iata?.toLowerCase();
  if (icao === q || iata === q) return 100;
  if (icao.startsWith(q)) return 80;
  if (airport.name.toLowerCase().startsWith(q)) return 60;
  if (airport.regionName.toLowerCase().startsWith(q)) return 50;
  if (haystack.includes(` ${q}`)) return 40;
  if (haystack.includes(q)) return 20;
  return 0;
}

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      // RFC 4180: a doubled quote inside a quoted field is a literal quote.
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      values.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current);
  return values.map((value) => value.trim());
}
