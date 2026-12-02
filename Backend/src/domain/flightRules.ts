/**
 * Pure aviation rules: weather classification, risk scoring and the
 * GO / CAUTION / NO-GO decision. No I/O lives here so it is trivially testable.
 */
import { FlightCategory, PilotDecision, RiskLevel, SkyCondition, WeatherPoint } from './types';

/** A weather point before it is placed on the route timeline. */
export type ClassifiedWeather = Omit<WeatherPoint, 'etaUtc' | 'atEta'>;

// Present-weather TS groups (TS, +TSRA, VCTS…) or cloud layers tagged CB/TCU (BKN025CB).
const CONVECTIVE_PATTERN = /(?:^|\s)(?:\+|-|VC)?TS[A-Z]*(?=\s|$)|\d{3}(?:CB|TCU)\b|(?:^|\s)CB(?=\s|$)/;

/** Thunderstorm / cumulonimbus / towering cumulus in a METAR or free-text description. */
export function hasConvectiveActivity(text: string): boolean {
  // Ignore the remarks section: it carries sensor flags such as "TSNO".
  const upper = (text || '').toUpperCase().split(' RMK ')[0];
  return CONVECTIVE_PATTERN.test(upper) || upper.includes('THUNDER');
}

/** Lowest broken or overcast layer, in feet. */
export function extractCeilingFt(metar: string): number | undefined {
  const layers = [...(metar || '').toUpperCase().matchAll(/\b(?:BKN|OVC|VV)(\d{3})/g)];
  if (!layers.length) return undefined;
  return Math.min(...layers.map((match) => Number.parseInt(match[1], 10) * 100));
}

/** FAA flight categories from visibility and ceiling. */
export function deriveFlightCategory(visibilityMeters: number, ceilingFt?: number): FlightCategory {
  const visibilitySm = visibilityMeters / 1609.34;
  const ceiling = ceilingFt ?? Number.POSITIVE_INFINITY;
  if (visibilitySm < 1 || ceiling < 500) return 'LIFR';
  if (visibilitySm < 3 || ceiling < 1000) return 'IFR';
  if (visibilitySm <= 5 || ceiling <= 3000) return 'MVFR';
  return 'VFR';
}

/** 1 (benign) … 10 (severe) score for a single observation. */
export function weatherRisk(description: string, visibilityMeters: number, windSpeedMps: number): number {
  const text = description.toLowerCase();
  let risk = 1;
  if (text.includes('cloud') || /\b(bkn|ovc)\d{3}/.test(text)) risk += 1.5;
  if (text.includes('rain') || /\b[-+]?(?:ra|dz|shra)\b/.test(text)) risk += 2.5;
  if (text.includes('snow') || /\b[-+]?sn\b/.test(text)) risk += 4;
  if (text.includes('mist') || text.includes('fog') || /\b(?:br|fg)\b/.test(text)) risk += 2.5;
  if (hasConvectiveActivity(description)) risk += 5;
  if (visibilityMeters < 1600) risk += 3;
  else if (visibilityMeters < 5000) risk += 1.5;
  if (windSpeedMps > 15) risk += 3;
  else if (windSpeedMps > 10) risk += 1.5;
  return Math.min(10, Number(risk.toFixed(2)));
}

export interface WeatherObservation {
  ident: string;
  description: string;
  rawMetar?: string;
  condition: SkyCondition;
  temperatureC: number;
  humidity: number;
  pressureHpa?: number;
  visibilityMeters: number;
  windSpeedMps: number;
  windDirectionDeg?: number;
  source: WeatherPoint['source'];
}

/** Turns a raw provider observation into a fully classified WeatherPoint. */
export function classifyObservation(observation: WeatherObservation): ClassifiedWeather {
  const text = observation.rawMetar ?? observation.description;
  const ceilingFt = extractCeilingFt(text);
  const cbDetected = hasConvectiveActivity(text);
  const baseRisk = weatherRisk(text, observation.visibilityMeters, observation.windSpeedMps);
  return {
    ...observation,
    ceilingFt,
    cbDetected,
    flightCategory: deriveFlightCategory(observation.visibilityMeters, ceilingFt),
    riskWeight: cbDetected ? Math.max(baseRisk, 6) : baseRisk,
  };
}

export function riskLevelFor(routeWeight: number): RiskLevel {
  if (routeWeight >= 7) return 'severe';
  if (routeWeight >= 4.5) return 'high';
  if (routeWeight >= 2.5) return 'moderate';
  return 'low';
}

export interface RouteAssessment {
  routeWeight: number;
  riskLevel: RiskLevel;
  pilotDecision: PilotDecision;
  reasons: string[];
}

export function assessRoute(weather: ClassifiedWeather[], isNightOperation: boolean): RouteAssessment {
  const routeWeight = Number(
    (weather.reduce((total, point) => total + point.riskWeight, 0) / Math.max(weather.length, 1)).toFixed(2),
  );
  const riskLevel = riskLevelFor(routeWeight);

  const noGo: string[] = [];
  const caution: string[] = [];
  const idents = (points: ClassifiedWeather[]) => points.map((point) => point.ident).join(', ');

  const convective = weather.filter((point) => point.cbDetected);
  const lifr = weather.filter((point) => point.flightCategory === 'LIFR');
  const ifr = weather.filter((point) => point.flightCategory === 'IFR');
  const mvfr = weather.filter((point) => point.flightCategory === 'MVFR');

  if (convective.length) noGo.push(`Convective activity (CB/TS) at ${idents(convective)}`);
  if (lifr.length) noGo.push(`LIFR conditions at ${idents(lifr)}`);
  if (riskLevel === 'severe' || riskLevel === 'high') noGo.push(`Route risk ${routeWeight.toFixed(1)}/10 is ${riskLevel}`);

  if (ifr.length) caution.push(`IFR conditions at ${idents(ifr)}`);
  if (riskLevel === 'moderate') caution.push(`Moderate route risk (${routeWeight.toFixed(1)}/10)`);
  if (isNightOperation) caution.push('Night operation — IFR flight plan required');
  if (mvfr.length && !ifr.length) caution.push(`Marginal VFR at ${idents(mvfr)}`);

  if (noGo.length) return { routeWeight, riskLevel, pilotDecision: 'NO-GO', reasons: [...noGo, ...caution] };
  if (caution.length) return { routeWeight, riskLevel, pilotDecision: 'CAUTION', reasons: caution };
  return { routeWeight, riskLevel, pilotDecision: 'GO', reasons: ['All route weather within VFR limits'] };
}
