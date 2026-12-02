import { createContext, PropsWithChildren, useCallback, useContext, useMemo, useState } from 'react';
import { flightApi } from '../../api/flightApi';
import { ActiveFlightsResult, LiveFlight, LiveFlightDetail, RouteIntelligence } from '../../api/types';
import { config } from '../../config/env';
import { LiveLinkStatus, useLiveFlight } from '../../hooks/useLiveFlight';
import { ResourceState, useResource } from '../../hooks/useResource';

export const flightKey = (flight: LiveFlight) => `${flight.provider}:${flight.icao24 ?? flight.id}`;

interface FlightDetailValue {
  routeId: string;
  aircraft: string;
  departIn: number;
  intelligence: ResourceState<RouteIntelligence>;
  traffic: ResourceState<ActiveFlightsResult>;
  selectedFlight: LiveFlight | undefined;
  selectedFlightKey: string | undefined;
  selectFlight: (flight: LiveFlight | undefined) => void;
  liveDetail: LiveFlightDetail | undefined;
  liveStatus: LiveLinkStatus;
  selectedWaypoint: number | undefined;
  selectWaypoint: (index: number | undefined) => void;
}

const FlightDetailContext = createContext<FlightDetailValue | undefined>(undefined);

export function FlightDetailProvider({ routeId, aircraft, departIn, children }: PropsWithChildren<{ routeId: string; aircraft: string; departIn: number }>) {
  const intelligence = useResource((signal) => flightApi.getRouteIntelligence(routeId, aircraft, departIn, { signal }), [routeId, aircraft, departIn], {
    keepPreviousData: true,
  });
  const traffic = useResource((signal) => flightApi.getTraffic(routeId, { signal }), [routeId], {
    refreshIntervalMs: config.polling.trafficMs,
    keepPreviousData: true,
  });

  const [selectedFlightKey, setSelectedFlightKey] = useState<string>();
  const [selectedWaypoint, setSelectedWaypoint] = useState<number>();

  const listedFlight = traffic.data?.flights.find((flight) => flightKey(flight) === selectedFlightKey);
  const live = useLiveFlight(listedFlight?.provider, listedFlight?.icao24 ?? listedFlight?.id, routeId);
  // Prefer the streamed position; fall back to the last traffic snapshot.
  const selectedFlight = live.detail?.flight ?? listedFlight;

  const selectFlight = useCallback((flight: LiveFlight | undefined) => {
    setSelectedFlightKey((current) => (flight && flightKey(flight) !== current ? flightKey(flight) : undefined));
  }, []);
  const selectWaypoint = useCallback((index: number | undefined) => {
    setSelectedWaypoint((current) => (current === index ? undefined : index));
  }, []);

  const value = useMemo<FlightDetailValue>(
    () => ({
      routeId,
      aircraft,
      departIn,
      intelligence,
      traffic,
      selectedFlight,
      selectedFlightKey: listedFlight ? selectedFlightKey : undefined,
      selectFlight,
      liveDetail: live.detail,
      liveStatus: live.status,
      selectedWaypoint,
      selectWaypoint,
    }),
    [routeId, aircraft, departIn, intelligence, traffic, selectedFlight, listedFlight, selectedFlightKey, selectFlight, live.detail, live.status, selectedWaypoint, selectWaypoint],
  );

  return <FlightDetailContext.Provider value={value}>{children}</FlightDetailContext.Provider>;
}

export function useFlightDetail(): FlightDetailValue {
  const context = useContext(FlightDetailContext);
  if (!context) throw new Error('useFlightDetail must be used inside FlightDetailProvider');
  return context;
}
