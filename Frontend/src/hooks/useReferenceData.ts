import { flightApi } from '../api/flightApi';
import { AircraftCatalog, ProvidersStatus } from '../api/types';
import { useResource } from './useResource';

// Reference data rarely changes; share one in-flight request across all consumers.
let aircraftRequest: Promise<AircraftCatalog> | undefined;
let providersRequest: Promise<ProvidersStatus> | undefined;

export function useAircraftCatalog() {
  return useResource(() => {
    aircraftRequest ??= flightApi.getAircraft().catch((error) => {
      aircraftRequest = undefined;
      throw error;
    });
    return aircraftRequest;
  }, []);
}

export function useProvidersStatus() {
  return useResource(() => {
    providersRequest ??= flightApi.getProviders().catch((error) => {
      providersRequest = undefined;
      throw error;
    });
    return providersRequest;
  }, []);
}
