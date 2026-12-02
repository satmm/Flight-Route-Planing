export interface AircraftProfile {
  code: string;
  name: string;
  category: 'narrow-body' | 'wide-body' | 'regional';
  /** Average trip burn including climb/descent, kg per km. */
  burnKgPerKm: number;
  cruiseSpeedKt: number;
  cruiseAltitudeFt: number;
}

export const AIRCRAFT_CATALOG: readonly AircraftProfile[] = [
  { code: 'A320', name: 'Airbus A320neo', category: 'narrow-body', burnKgPerKm: 2.55, cruiseSpeedKt: 450, cruiseAltitudeFt: 37000 },
  { code: 'A321', name: 'Airbus A321neo', category: 'narrow-body', burnKgPerKm: 2.9, cruiseSpeedKt: 450, cruiseAltitudeFt: 37000 },
  { code: 'B738', name: 'Boeing 737-800', category: 'narrow-body', burnKgPerKm: 2.65, cruiseSpeedKt: 455, cruiseAltitudeFt: 37000 },
  { code: 'AT76', name: 'ATR 72-600', category: 'regional', burnKgPerKm: 1.1, cruiseSpeedKt: 275, cruiseAltitudeFt: 25000 },
  { code: 'B789', name: 'Boeing 787-9', category: 'wide-body', burnKgPerKm: 5.4, cruiseSpeedKt: 490, cruiseAltitudeFt: 41000 },
  { code: 'A359', name: 'Airbus A350-900', category: 'wide-body', burnKgPerKm: 5.8, cruiseSpeedKt: 490, cruiseAltitudeFt: 41000 },
  { code: 'B77W', name: 'Boeing 777-300ER', category: 'wide-body', burnKgPerKm: 7.5, cruiseSpeedKt: 490, cruiseAltitudeFt: 39000 },
];

export const DEFAULT_AIRCRAFT = 'A320';

const GENERIC: AircraftProfile = {
  code: 'GENERIC',
  name: 'Generic narrow-body',
  category: 'narrow-body',
  burnKgPerKm: 2.75,
  cruiseSpeedKt: 450,
  cruiseAltitudeFt: 35000,
};

export function getAircraftProfile(code: string): AircraftProfile {
  const normalized = code.trim().toUpperCase();
  return AIRCRAFT_CATALOG.find((aircraft) => aircraft.code === normalized) ?? { ...GENERIC, code: normalized };
}
