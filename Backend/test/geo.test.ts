import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RouteNode } from '../src/domain/types';
import { haversineKm, interpolateRoute, routeContextForPoint, routeDistanceKm } from '../src/lib/geo';
import { computeSunWindow } from '../src/lib/solar';

const delhi: RouteNode = { ident: 'VIDP', name: 'Delhi', lat: 28.5665, lon: 77.1031, type: 'departure' };
const bengaluru: RouteNode = { ident: 'VOBL', name: 'Bengaluru', lat: 13.1979, lon: 77.7063, type: 'arrival' };

describe('geo', () => {
  it('computes great-circle distance', () => {
    const km = haversineKm({ latitude: delhi.lat, longitude: delhi.lon }, { latitude: bengaluru.lat, longitude: bengaluru.lon });
    assert.ok(Math.abs(km - 1709) < 10, `expected ~1709 km, got ${km}`);
  });

  it('keeps an offset route longer than the direct one', () => {
    const direct = routeDistanceKm(interpolateRoute(delhi, bengaluru, 4));
    const offset = routeDistanceKm(interpolateRoute(delhi, bengaluru, 4, 120));
    assert.ok(offset > direct);
  });

  it('locates a point halfway along the route', () => {
    const nodes = interpolateRoute(delhi, bengaluru, 4);
    const context = routeContextForPoint(nodes, { latitude: 20.88, longitude: 77.5 });
    assert.ok(context.progressPercent > 40 && context.progressPercent < 60);
    assert.ok(context.distanceFromRouteKm < 25);
  });
});

describe('solar', () => {
  it('matches published sunrise/sunset for Delhi within a few minutes', () => {
    // 2 Dec 2026 — sunrise ≈ 01:29Z (06:59 IST), sunset ≈ 11:54Z (17:24 IST)
    const window = computeSunWindow(delhi.lat, delhi.lon, new Date('2026-12-02T06:00:00Z'));
    assert.ok(window);
    const minutes = (iso: string) => new Date(iso).getUTCHours() * 60 + new Date(iso).getUTCMinutes();
    assert.ok(Math.abs(minutes(window.sunriseUtc) - (1 * 60 + 29)) <= 6, window.sunriseUtc);
    assert.ok(Math.abs(minutes(window.sunsetUtc) - (11 * 60 + 54)) <= 6, window.sunsetUtc);
  });
});

describe('eta', () => {
  it('spreads ETAs by distance and lands on block time', async () => {
    const { computeNodeEtas } = await import('../src/domain/eta');
    const nodes = interpolateRoute(delhi, bengaluru, 4);
    const offBlocks = new Date('2026-12-02T06:00:00Z');
    const etas = computeNodeEtas(nodes, 160, offBlocks);
    assert.equal(etas[0].toISOString(), offBlocks.toISOString());
    assert.equal(etas[etas.length - 1].getTime() - offBlocks.getTime(), 160 * 60_000);
    for (let i = 1; i < etas.length; i += 1) assert.ok(etas[i] > etas[i - 1]);
  });
});

describe('aviationstack time correction', () => {
  it('re-interprets local wall time in the airport time zone', async () => {
    const { localWallTimeToUtc } = await import('../src/providers/flightScheduleProvider');
    // 15:05 local in Hyderabad (UTC+5:30) is 09:35Z
    assert.equal(localWallTimeToUtc('2026-12-02T15:05:00+00:00', 'Asia/Kolkata'), '2026-12-02T09:35:00.000Z');
    // 08:00 local in New York in winter (UTC−5) is 13:00Z
    assert.equal(localWallTimeToUtc('2026-12-02T08:00:00+00:00', 'America/New_York'), '2026-12-02T13:00:00.000Z');
  });
});

describe('airport repository', () => {
  it('falls back to bundled data when AIRPORT_CSV_PATH points at a missing file', async () => {
    const { AirportRepository } = await import('../src/repositories/airportRepository');
    const repository = new AirportRepository('./public/iata-icao.csv');
    const [match] = await repository.search('VIDP', 1);
    assert.equal(match?.icao, 'VIDP');
  });
});
