import axios, { AxiosInstance } from 'axios';
import { env } from '../config/env';
import { ClassifiedWeather, classifyObservation } from '../domain/flightRules';
import { EtaForecast, RouteNode, SkyCondition, WeatherPoint } from '../domain/types';
import { round } from '../lib/geo';
import { retry } from '../lib/retry';
import { metrics } from '../monitoring/metrics';

export interface WeatherProvider {
  /** Weather for every node, plus the forecast at the time the aircraft is expected there. */
  getRouteWeather(nodes: RouteNode[], etas: Date[]): Promise<WeatherPoint[]>;
}

const HOURLY_FIELDS = [
  'temperature_2m',
  'relative_humidity_2m',
  'pressure_msl',
  'wind_speed_10m',
  'wind_direction_10m',
  'visibility',
  'weather_code',
  'precipitation_probability',
].join(',');

/**
 * Current conditions: aviationweather.gov METAR for airports, Open-Meteo model
 * data for enroute fixes, deterministic synthetic values as a last resort.
 * Forecast at ETA: one batched Open-Meteo hourly request for all nodes.
 */
export class CompositeWeatherProvider implements WeatherProvider {
  private readonly aviationClient: AxiosInstance;
  private readonly openMeteoClient: AxiosInstance;

  constructor() {
    this.aviationClient = axios.create({ baseURL: env.AVIATION_WEATHER_BASE_URL, timeout: 5000 });
    this.openMeteoClient = axios.create({ baseURL: env.OPEN_METEO_BASE_URL, timeout: 6000 });
  }

  async getRouteWeather(nodes: RouteNode[], etas: Date[]): Promise<WeatherPoint[]> {
    const forecasts = await this.getForecastsAtEta(nodes, etas);

    return Promise.all(
      nodes.map(async (node, index) => {
        const forecast = forecasts[index];
        const isAirport = node.type !== 'waypoint' && /^[A-Z0-9]{4}$/.test(node.ident);
        const observed =
          (isAirport ? await this.getMetar(node) : undefined) ??
          (forecast ? fromForecast(node, forecast) : undefined) ??
          syntheticWeather(node);
        return { ...observed, etaUtc: etas[index].toISOString(), atEta: forecast };
      }),
    );
  }

  private async getForecastsAtEta(nodes: RouteNode[], etas: Date[]): Promise<(EtaForecast | undefined)[]> {
    try {
      const response = await retry(() =>
        this.openMeteoClient.get('/forecast', {
          params: {
            latitude: nodes.map((node) => round(node.lat, 3)).join(','),
            longitude: nodes.map((node) => round(node.lon, 3)).join(','),
            hourly: HOURLY_FIELDS,
            wind_speed_unit: 'kn',
            timezone: 'GMT',
            forecast_days: 3,
          },
        }),
      );
      // A single coordinate returns an object; several return an array.
      const locations: OpenMeteoHourly[] = Array.isArray(response.data) ? response.data : [response.data];
      metrics.recordProviderEvent('openMeteoSuccess');
      return nodes.map((_, index) => pickHour(locations[index], etas[index]));
    } catch {
      return nodes.map(() => undefined);
    }
  }

  private async getMetar(node: RouteNode): Promise<ClassifiedWeather | undefined> {
    try {
      const response = await retry(() =>
        this.aviationClient.get('/metar', { params: { ids: node.ident, format: 'json' } }),
      );
      const observation = Array.isArray(response.data) ? response.data[0] : undefined;
      if (!observation) return undefined;
      metrics.recordProviderEvent('aviationWeatherSuccess');

      const temperatureC = toNumber(observation.temp, 15);
      const dewpointC = toNumber(observation.dewp, temperatureC - 5);
      const wx = typeof observation.wxString === 'string' ? observation.wxString : '';
      return classifyObservation({
        ident: node.ident,
        description: wx ? decodeWx(wx) : summarizeClouds(observation.clouds) || 'No significant weather',
        condition: conditionFromMetar(wx, observation.clouds),
        rawMetar: typeof observation.rawOb === 'string' ? observation.rawOb : undefined,
        temperatureC,
        humidity: relativeHumidity(temperatureC, dewpointC),
        pressureHpa: observation.altim !== undefined ? Math.round(toNumber(observation.altim, 1013)) : undefined,
        // `visib` is statute miles and may be a string such as "10+".
        visibilityMeters: Math.round(toNumber(observation.visib, 10) * 1609.34),
        windSpeedMps: round(toNumber(observation.wspd, 0) * 0.514444, 1),
        windDirectionDeg: typeof observation.wdir === 'number' ? observation.wdir : undefined,
        source: 'aviationweather',
      });
    } catch {
      return undefined;
    }
  }
}

// ── Open-Meteo mapping ────────────────────────────────────────────────────

interface OpenMeteoHourly {
  hourly?: Record<string, (number | string | null)[]> & { time?: string[] };
}

function pickHour(location: OpenMeteoHourly | undefined, eta: Date): EtaForecast | undefined {
  const hourly = location?.hourly;
  const times = hourly?.time;
  if (!hourly || !times?.length) return undefined;

  const first = Date.parse(`${times[0]}Z`);
  const index = Math.min(times.length - 1, Math.max(0, Math.round((eta.getTime() - first) / 3_600_000)));
  const value = (field: string, fallback: number) => toNumber(hourly[field]?.[index], fallback);
  const code = value('weather_code', 0);

  return {
    validAt: new Date(`${times[index]}Z`).toISOString(),
    temperatureC: round(value('temperature_2m', 15), 1),
    humidity: Math.round(value('relative_humidity_2m', 50)),
    pressureHpa: Math.round(value('pressure_msl', 1013)),
    windSpeedKt: Math.round(value('wind_speed_10m', 0)),
    windDirectionDeg: Math.round(value('wind_direction_10m', 0)),
    visibilityMeters: Math.round(value('visibility', 10_000)),
    precipitationProbability: Math.round(value('precipitation_probability', 0)),
    condition: conditionFromWmo(code),
    description: describeWmo(code),
  };
}

function fromForecast(node: RouteNode, forecast: EtaForecast): ClassifiedWeather {
  return classifyObservation({
    ident: node.ident,
    description: forecast.description,
    condition: forecast.condition,
    temperatureC: forecast.temperatureC,
    humidity: forecast.humidity,
    pressureHpa: forecast.pressureHpa,
    visibilityMeters: forecast.visibilityMeters,
    windSpeedMps: round(forecast.windSpeedKt * 0.514444, 1),
    windDirectionDeg: forecast.windDirectionDeg,
    source: 'openmeteo',
  });
}

/** WMO weather interpretation codes (Open-Meteo). */
function conditionFromWmo(code: number): SkyCondition {
  if (code >= 95) return 'thunderstorm';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rain';
  if ([51, 53, 55, 56, 57].includes(code)) return 'drizzle';
  if ([45, 48].includes(code)) return 'fog';
  if (code === 3) return 'overcast';
  if (code >= 1) return 'partly-cloudy';
  return 'clear';
}

function describeWmo(code: number): string {
  const text: Record<SkyCondition, string> = {
    clear: 'Clear sky',
    'partly-cloudy': 'Partly cloudy',
    overcast: 'Overcast',
    fog: 'Fog',
    drizzle: 'Drizzle',
    rain: code === 82 || code === 65 ? 'Heavy rain' : 'Rain',
    snow: 'Snow',
    thunderstorm: 'Thunderstorm',
  };
  return text[conditionFromWmo(code)];
}

// ── METAR mapping ─────────────────────────────────────────────────────────

const CLOUD_COVER: Record<string, string> = { FEW: 'Few', SCT: 'Scattered', BKN: 'Broken', OVC: 'Overcast', VV: 'Vertical visibility' };

function summarizeClouds(clouds: unknown): string {
  if (!Array.isArray(clouds) || !clouds.length) return '';
  const layer = clouds.find((item: { cover?: string }) => item.cover && CLOUD_COVER[item.cover]) as { cover: string; base?: number } | undefined;
  if (!layer) return clouds.some((item: { cover?: string }) => item.cover === 'CAVOK') ? 'Ceiling and visibility OK' : '';
  return layer.base ? `${CLOUD_COVER[layer.cover]} clouds at ${layer.base.toLocaleString('en-US')} ft` : `${CLOUD_COVER[layer.cover]} clouds`;
}

function conditionFromMetar(wx: string, clouds: unknown): SkyCondition {
  if (/TS/.test(wx)) return 'thunderstorm';
  if (/SN|SG|PL/.test(wx)) return 'snow';
  if (/RA|SH|GR/.test(wx)) return 'rain';
  if (/DZ/.test(wx)) return 'drizzle';
  if (/FG|BR|HZ|FU|DU|SA/.test(wx)) return 'fog';
  const covers = Array.isArray(clouds) ? clouds.map((item: { cover?: string }) => item.cover) : [];
  if (covers.some((cover) => cover === 'OVC' || cover === 'BKN' || cover === 'VV')) return 'overcast';
  if (covers.some((cover) => cover === 'FEW' || cover === 'SCT')) return 'partly-cloudy';
  return 'clear';
}

const WX_CODES: Record<string, string> = {
  TS: 'thunderstorm', RA: 'rain', DZ: 'drizzle', SN: 'snow', SH: 'showers', GR: 'hail', GS: 'small hail',
  FG: 'fog', BR: 'mist', HZ: 'haze', FU: 'smoke', DU: 'dust', SA: 'sand', SQ: 'squalls', FZ: 'freezing',
  VC: 'nearby', PL: 'ice pellets', SG: 'snow grains', UP: 'unknown precipitation',
};

/** "-TSRA BR" → "Light thunderstorm rain, mist". */
function decodeWx(wxString: string): string {
  const groups = wxString.trim().split(/\s+/).map((group) => {
    const intensity = group.startsWith('-') ? 'light ' : group.startsWith('+') ? 'heavy ' : '';
    const words = group.replace(/^[-+]/, '').match(/.{1,2}/g)?.map((code) => WX_CODES[code] ?? code) ?? [];
    return `${intensity}${words.join(' ')}`;
  });
  const text = groups.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ── Fallback & helpers ────────────────────────────────────────────────────

function syntheticWeather(node: RouteNode): ClassifiedWeather {
  metrics.recordProviderEvent('syntheticWeatherFallback');
  const seed = Math.abs(Math.sin(node.lat * 12.9898 + node.lon * 78.233));
  return classifyObservation({
    ident: node.ident,
    description: seed > 0.8 ? 'Broken clouds' : seed > 0.45 ? 'Scattered clouds' : 'Clear sky',
    condition: seed > 0.8 ? 'overcast' : seed > 0.45 ? 'partly-cloudy' : 'clear',
    temperatureC: round(12 + seed * 18, 1),
    humidity: Math.round(40 + seed * 40),
    pressureHpa: Math.round(1005 + seed * 15),
    visibilityMeters: Math.round(8000 + seed * 4000),
    windSpeedMps: round(3 + seed * 9, 1),
    windDirectionDeg: Math.round(seed * 360),
    source: 'synthetic',
  });
}

/** Magnus approximation. */
function relativeHumidity(temperatureC: number, dewpointC: number): number {
  const gamma = (t: number) => (17.625 * t) / (243.04 + t);
  return Math.round(Math.min(100, Math.max(0, 100 * Math.exp(gamma(dewpointC) - gamma(temperatureC)))));
}

function toNumber(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value ?? ''));
  return Number.isFinite(parsed) ? parsed : fallback;
}
