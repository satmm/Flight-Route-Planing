import { getAircraftProfile } from '../domain/aircraft';
import { FuelEstimate } from '../domain/types';
import { KM_PER_NM, round } from '../lib/geo';
import { metrics } from '../monitoring/metrics';

export interface FuelProvider {
  estimate(aircraft: string, distanceKm: number): Promise<FuelEstimate>;
}

/** CO2 emitted per kg of Jet-A burned (ICAO / CORSIA factor). */
const CO2_PER_KG_FUEL = 3.16;
/** Contingency + alternate + final reserve, as a share of trip fuel. */
const RESERVE_MULTIPLIER = 1.12;
/** Taxi, climb and descent overhead added to cruise time. */
const BLOCK_TIME_OVERHEAD_MIN = 25;

export class LocalFuelProvider implements FuelProvider {
  async estimate(aircraft: string, distanceKm: number): Promise<FuelEstimate> {
    metrics.recordProviderEvent('localFuelEstimate');
    const profile = getAircraftProfile(aircraft);
    const fuelKg = Math.round(distanceKm * profile.burnKgPerKm * RESERVE_MULTIPLIER);
    const cruiseMinutes = (distanceKm / KM_PER_NM / profile.cruiseSpeedKt) * 60;

    return {
      aircraft: profile.code,
      aircraftName: profile.name,
      distanceKm: round(distanceKm, 1),
      fuelKg,
      co2Kg: Math.round(fuelKg * CO2_PER_KG_FUEL),
      cruiseSpeedKt: profile.cruiseSpeedKt,
      cruiseAltitudeFt: profile.cruiseAltitudeFt,
      estimatedTimeMinutes: Math.round(cruiseMinutes + BLOCK_TIME_OVERHEAD_MIN),
      model: `${profile.name} nominal burn + 12% reserves`,
      source: 'local-estimator',
    };
  }
}
