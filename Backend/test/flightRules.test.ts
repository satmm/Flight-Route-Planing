import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  assessRoute,
  classifyObservation,
  deriveFlightCategory,
  extractCeilingFt,
  hasConvectiveActivity,
} from '../src/domain/flightRules';

const clearPoint = (ident: string) =>
  classifyObservation({
    ident,
    description: 'clear sky',
    condition: 'clear',
    temperatureC: 20,
    humidity: 50,
    visibilityMeters: 10_000,
    windSpeedMps: 4,
    source: 'openmeteo',
  });

describe('hasConvectiveActivity', () => {
  it('detects thunderstorm groups and CB cloud layers', () => {
    assert.equal(hasConvectiveActivity('METAR VIDP 021200Z 27010KT 3000 +TSRA BKN025CB 25/22 Q1005'), true);
    assert.equal(hasConvectiveActivity('VOBL 021200Z 09008KT 9999 FEW030CB 28/20 Q1012'), true);
    assert.equal(hasConvectiveActivity('VCTS'), true);
    assert.equal(hasConvectiveActivity('thunderstorm'), true);
  });

  it('ignores look-alikes and remarks', () => {
    assert.equal(hasConvectiveActivity('KJFK 021151Z 31012KT 10SM FEW250 08/M04 A3012 RMK AO2 TSNO'), false);
    assert.equal(hasConvectiveActivity('scattered clouds'), false);
  });
});

describe('extractCeilingFt', () => {
  it('returns the lowest broken/overcast layer', () => {
    assert.equal(extractCeilingFt('FEW008 BKN015 OVC040'), 1500);
    assert.equal(extractCeilingFt('SCT030'), undefined);
  });
});

describe('deriveFlightCategory', () => {
  it('follows FAA thresholds', () => {
    assert.equal(deriveFlightCategory(16_000), 'VFR');
    assert.equal(deriveFlightCategory(16_000, 2500), 'MVFR');
    assert.equal(deriveFlightCategory(3000), 'IFR');
    assert.equal(deriveFlightCategory(800), 'LIFR');
    assert.equal(deriveFlightCategory(16_000, 400), 'LIFR');
  });
});

describe('assessRoute', () => {
  it('returns GO for benign weather in daylight', () => {
    const result = assessRoute([clearPoint('AAAA'), clearPoint('BBBB')], false);
    assert.equal(result.pilotDecision, 'GO');
    assert.equal(result.riskLevel, 'low');
  });

  it('returns CAUTION for night operations', () => {
    assert.equal(assessRoute([clearPoint('AAAA')], true).pilotDecision, 'CAUTION');
  });

  it('returns NO-GO with a reason when convective weather is on the route', () => {
    const storm = classifyObservation({
      ident: 'VOBL',
      description: '+TSRA',
      condition: 'thunderstorm',
      rawMetar: 'VOBL 021200Z 27015G30KT 2000 +TSRA BKN020CB 24/22 Q1004',
      temperatureC: 24,
      humidity: 90,
      visibilityMeters: 2000,
      windSpeedMps: 8,
      source: 'aviationweather',
    });
    const result = assessRoute([clearPoint('VIDP'), storm], false);
    assert.equal(result.pilotDecision, 'NO-GO');
    assert.match(result.reasons[0], /VOBL/);
  });
});
