import { RouteIntelligence, SkyCondition } from '../../api/types';
import { formatZulu } from '../../lib/units';

export interface ForecastHighlight {
  /** Short sentence for the scroll cue and the collapsed section header. */
  text: string;
  /** Whether the highlight is something the crew should actively look at. */
  important: boolean;
  condition?: SkyCondition;
}

const SEVERITY: Partial<Record<SkyCondition, number>> = { thunderstorm: 4, snow: 3, rain: 2, fog: 2, drizzle: 1 };

/**
 * Picks the single most relevant fact about the weather ahead, in priority order:
 * convective activity → IFR/LIFR → likely precipitation → otherwise a neutral summary.
 */
export function forecastHighlight(intel: RouteIntelligence): ForecastHighlight {
  const points = intel.weather;

  const storm = points.find((point) => point.cbDetected || point.atEta?.condition === 'thunderstorm');
  if (storm) return { text: `Thunderstorms near ${storm.ident} at ${formatZulu(storm.etaUtc)}`, important: true, condition: 'thunderstorm' };

  const lowVis = points.find((point) => point.flightCategory === 'LIFR' || point.flightCategory === 'IFR');
  if (lowVis) return { text: `${lowVis.flightCategory} conditions at ${lowVis.ident}`, important: true, condition: lowVis.atEta?.condition ?? lowVis.condition };

  const wettest = [...points].sort((a, b) => (b.atEta?.precipitationProbability ?? 0) - (a.atEta?.precipitationProbability ?? 0))[0];
  const rain = wettest?.atEta?.precipitationProbability ?? 0;
  if (wettest && rain >= 40) {
    const condition = wettest.atEta?.condition;
    return { text: `${rain}% chance of rain at ${wettest.ident} (${formatZulu(wettest.etaUtc)})`, important: true, condition: condition && SEVERITY[condition] ? condition : 'rain' };
  }

  return { text: `${points.length} points · no significant weather expected`, important: false, condition: 'partly-cloudy' };
}
