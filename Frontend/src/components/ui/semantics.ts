import { Theme } from '@mui/material/styles';
import { FlightCategory, PilotDecision, RiskLevel } from '../../api/types';

type Tone = 'success' | 'warning' | 'error' | 'info' | 'primary';

export const decisionTone: Record<PilotDecision, Tone> = { GO: 'success', CAUTION: 'warning', 'NO-GO': 'error' };
export const riskTone: Record<RiskLevel, Tone> = { low: 'success', moderate: 'warning', high: 'error', severe: 'error' };

/** Standard sectional-chart colours: VFR green, MVFR blue, IFR red, LIFR magenta. */
export function categoryColor(theme: Theme, category: FlightCategory): string {
  switch (category) {
    case 'VFR':
      return theme.palette.success.main;
    case 'MVFR':
      return theme.palette.info.main;
    case 'IFR':
      return theme.palette.error.main;
    case 'LIFR':
      return theme.palette.lifr;
  }
}

/** Altitude bands for traffic: low (terminal), mid, cruise. */
export function altitudeColor(theme: Theme, feet: number | undefined): string {
  if (feet === undefined) return theme.palette.text.disabled;
  if (feet < 10_000) return theme.palette.warning.main;
  if (feet < 25_000) return theme.palette.info.main;
  return theme.palette.secondary.main;
}
