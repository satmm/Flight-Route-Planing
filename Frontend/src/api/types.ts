/**
 * API contracts. Mirrors Backend/src/domain/types.ts — keep both in sync.
 */

export interface Airport {
  countryCode: string;
  regionName: string;
  iata?: string;
  icao: string;
  name: string;
  latitude: number;
  longitude: number;
}

export interface AircraftProfile {
  code: string;
  name: string;
  category: 'narrow-body' | 'wide-body' | 'regional';
  burnKgPerKm: number;
  cruiseSpeedKt: number;
  cruiseAltitudeFt: number;
}

export interface AircraftCatalog {
  default: string;
  aircraft: AircraftProfile[];
}

export interface FlightPlanSummary {
  id: string;
  fromICAO: string;
  toICAO: string;
  fromName: string;
  toName: string;
  /** Kilometres. */
  distance: number;
  waypoints: string;
  waypointCount: number;
  source: 'flightplandb' | 'generated';
  variant?: 'direct' | 'economy' | 'weather-avoidance';
}

export interface RouteNode {
  ident: string;
  name: string;
  lat: number;
  lon: number;
  type: 'departure' | 'waypoint' | 'arrival';
}

export interface FlightPlanDetail extends FlightPlanSummary {
  route: { nodes: RouteNode[] };
}

export type FlightCategory = 'VFR' | 'MVFR' | 'IFR' | 'LIFR';
export type SkyCondition = 'clear' | 'partly-cloudy' | 'overcast' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'thunderstorm';

/** Model forecast for a route point at the hour the aircraft is expected there. */
export interface EtaForecast {
  validAt: string;
  temperatureC: number;
  humidity: number;
  pressureHpa: number;
  windSpeedKt: number;
  windDirectionDeg: number;
  visibilityMeters: number;
  precipitationProbability: number;
  condition: SkyCondition;
  description: string;
}

export interface WeatherPoint {
  ident: string;
  description: string;
  condition: SkyCondition;
  rawMetar?: string;
  temperatureC: number;
  humidity: number;
  pressureHpa?: number;
  visibilityMeters: number;
  windSpeedMps: number;
  windDirectionDeg?: number;
  ceilingFt?: number;
  riskWeight: number;
  cbDetected: boolean;
  flightCategory: FlightCategory;
  source: 'aviationweather' | 'openmeteo' | 'synthetic';
  /** Estimated time over this point (off-blocks for the departure airport). */
  etaUtc: string;
  atEta?: EtaForecast;
}

export interface FuelEstimate {
  aircraft: string;
  aircraftName: string;
  distanceKm: number;
  fuelKg: number;
  co2Kg: number;
  cruiseSpeedKt: number;
  cruiseAltitudeFt: number;
  estimatedTimeMinutes: number;
  model: string;
  source: 'local-estimator';
}

export type LiveFlightProvider = 'opensky' | 'adsbfi' | 'adsblol' | 'mock';

export interface LiveFlight {
  id: string;
  provider: LiveFlightProvider;
  callsign?: string;
  icao24?: string;
  registration?: string;
  aircraftType?: string;
  operator?: string;
  originCountry?: string;
  latitude: number;
  longitude: number;
  altitudeMeters?: number;
  geoAltitudeMeters?: number;
  speedKnots?: number;
  headingDegrees?: number;
  verticalRate?: number;
  squawk?: string;
  onGround: boolean;
  lastSeen: string;
  sourceUpdatedAt: string;
  demo: boolean;
}

export interface ActiveFlightsResult {
  flights: LiveFlight[];
  source: LiveFlightProvider;
  generatedAt: string;
  demo: boolean;
}

export interface RouteContext {
  distanceFromRouteKm: number;
  progressPercent: number;
  remainingDistanceKm: number;
}

export interface LiveFlightDetail {
  flight: LiveFlight;
  routeContext?: RouteContext;
  generatedAt: string;
}

export interface ScheduleEndpoint {
  airport?: string;
  iata?: string;
  icao?: string;
  terminal?: string;
  gate?: string;
  delayMinutes?: number;
  scheduledUtc?: string;
  estimatedUtc?: string;
  actualUtc?: string;
}

export interface FlightSchedule {
  flightIata?: string;
  flightIcao?: string;
  airline?: string;
  status: 'scheduled' | 'active' | 'landed' | 'cancelled' | 'incident' | 'diverted' | 'unknown';
  departure: ScheduleEndpoint;
  arrival: ScheduleEndpoint;
  source: 'aviationstack';
}

export type PilotDecision = 'GO' | 'CAUTION' | 'NO-GO';
export type RiskLevel = 'low' | 'moderate' | 'high' | 'severe';

export interface SunWindow {
  sunriseUtc: string;
  sunsetUtc: string;
}

export interface RouteIntelligence {
  flight: FlightPlanDetail;
  aircraft: string;
  weather: WeatherPoint[];
  fuel: FuelEstimate;
  departureUtc: string;
  arrivalUtc: string;
  routeWeight: number;
  riskLevel: RiskLevel;
  pilotDecision: PilotDecision;
  decisionReasons: string[];
  isNightOperation: boolean;
  sunriseSunsetWindow: SunWindow | null;
  generatedAt: string;
}

export type ProviderState = 'ok' | 'degraded' | 'disabled' | 'unconfigured';

interface ProviderStatus {
  provider: string;
  configured: boolean;
  state: ProviderState;
  reason?: string;
  requiresKey?: string;
  fallback?: string;
}

export interface ProvidersStatus {
  flightPlans: ProviderStatus;
  traffic: ProviderStatus;
  schedules: ProviderStatus & { usage?: { used: number; budget: number; month: string } };
  weather: ProviderStatus;
  airports: ProviderStatus;
  fuel: ProviderStatus;
  daylight: ProviderStatus;
}
