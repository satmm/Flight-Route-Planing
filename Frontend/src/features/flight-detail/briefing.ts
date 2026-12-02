import { RouteIntelligence } from '../../api/types';
import { formatDuration, formatInt, formatZulu, kmToNm, msToKnots } from '../../lib/units';

/** Plain-text pre-flight brief suitable for printing or pasting into an EFB. */
export function buildTextBrief(intel: RouteIntelligence, notes: string): string {
  const { flight, fuel } = intel;
  const line = '─'.repeat(56);
  const sun = intel.sunriseSunsetWindow;
  const weather = intel.weather
    .map((point) => {
      const wind = `${point.windDirectionDeg !== undefined ? String(Math.round(point.windDirectionDeg)).padStart(3, '0') : 'VRB'}/${Math.round(msToKnots(point.windSpeedMps))}kt`;
      const f = point.atEta;
      const atEta = f ? `  @${formatZulu(point.etaUtc)}: ${Math.round(f.temperatureC)}°C ${f.humidity}% ${f.pressureHpa}hPa ${f.description}` : '';
      return `  ${point.ident.padEnd(6)} ${point.flightCategory.padEnd(5)} ${wind.padEnd(10)} vis ${(point.visibilityMeters / 1000).toFixed(1)}km  ${point.description}${atEta}`;
    })
    .join('\n');

  return [
    `ROUTEIQ FLIGHT BRIEF — ${flight.fromICAO} → ${flight.toICAO}`,
    `Generated ${new Date().toISOString().replace('T', ' ').slice(0, 16)}Z`,
    line,
    `DECISION     ${intel.pilotDecision}  (route risk ${intel.routeWeight.toFixed(1)}/10, ${intel.riskLevel})`,
    ...intel.decisionReasons.map((reason) => `             • ${reason}`),
    line,
    `ROUTE        ${flight.fromName} → ${flight.toName}`,
    `             ${flight.waypoints}`,
    `DISTANCE     ${formatInt(kmToNm(flight.distance))} nm / ${formatInt(flight.distance)} km`,
    `AIRCRAFT     ${fuel.aircraftName} (${fuel.aircraft}) · cruise ${fuel.cruiseSpeedKt} kt`,
    `SCHEDULE     off-blocks ${formatZulu(intel.departureUtc)} · arrival ${formatZulu(intel.arrivalUtc)} (${formatDuration(fuel.estimatedTimeMinutes)})`,
    `FUEL         ${formatInt(fuel.fuelKg)} kg incl. reserves · CO₂ ${formatInt(fuel.co2Kg)} kg`,
    `DAYLIGHT     ${sun ? `sunrise ${formatZulu(sun.sunriseUtc)} · sunset ${formatZulu(sun.sunsetUtc)}` : 'n/a'}${intel.isNightOperation ? ' · NIGHT OPERATION' : ''}`,
    line,
    'WEATHER',
    weather,
    line,
    'NOTES',
    notes.trim() || '  —',
    line,
    'PLANNING USE ONLY — NOT FOR NAVIGATION',
  ].join('\n');
}

export function briefFilename(intel: RouteIntelligence, extension: 'txt' | 'json'): string {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  return `brief_${intel.flight.fromICAO}-${intel.flight.toICAO}_${stamp}Z.${extension}`;
}
