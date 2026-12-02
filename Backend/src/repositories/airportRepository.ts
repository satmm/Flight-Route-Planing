import fs from 'node:fs/promises';
import { airportCsvPath } from '../config/env';
import { logger } from '../config/logger';
import { Airport } from '../domain/types';

interface IndexedAirport {
  airport: Airport;
  haystack: string;
}

/**
 * Read-only airport store backed by the bundled IATA/ICAO CSV (~9k rows).
 * Loaded once, then served from memory with an ICAO index.
 */
export class AirportRepository {
  private loading?: Promise<void>;
  private byIcao = new Map<string, Airport>();
  private indexed: IndexedAirport[] = [];

  constructor(private readonly csvPath = airportCsvPath) {}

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
    const raw = await fs.readFile(this.csvPath, 'utf8');
    const [, ...rows] = raw.split(/\r?\n/).filter(Boolean);

    const airports = rows
      .map((row): Airport => {
        const [countryCode, regionName, iata, icao, name, latitude, longitude] = parseCsvLine(row);
        return {
          countryCode,
          regionName,
          iata: iata || undefined,
          icao: icao.toUpperCase(),
          name,
          latitude: Number(latitude),
          longitude: Number(longitude),
        };
      })
      .filter((airport) => airport.icao && Number.isFinite(airport.latitude) && Number.isFinite(airport.longitude));

    this.byIcao = new Map(airports.map((airport) => [airport.icao, airport]));
    this.indexed = airports.map((airport) => ({
      airport,
      haystack: [airport.name, airport.regionName, airport.countryCode].join(' ').toLowerCase(),
    }));
    logger.info({ count: airports.length, path: this.csvPath }, 'Airport database loaded');
  }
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
