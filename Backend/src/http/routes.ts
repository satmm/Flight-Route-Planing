import { Router } from 'express';
import { createFlightController } from './controllers/flightController';
import { createSystemController } from './controllers/systemController';

type FlightController = ReturnType<typeof createFlightController>;
type SystemController = ReturnType<typeof createSystemController>;

/**
 * REST surface, mounted at /api.
 *
 *   GET  /health · /providers · /metrics
 *   GET  /aircraft
 *   GET  /airports?q=
 *   GET  /flightplans?fromICAO=&toICAO=
 *   POST /routes                          { fromICAO, toICAO }
 *   GET  /flightplans/:id
 *   GET  /flightplans/:id/intelligence?aircraft=
 *   GET  /flightplans/:id/traffic?radiusKm=&limit=
 *   GET  /flights/:provider/:flightId?routeId=
 *   GET  /flights/:provider/:flightId/track
 *   GET  /fuel?aircraft=&distance=
 *   GET  /schedules/:callsign             airline, origin/destination, times (aviationstack)
 */
export function createApiRouter(flights: FlightController, system: SystemController): Router {
  const router = Router();

  router.get('/health', system.health);
  router.get('/providers', system.providers);
  router.get('/metrics', system.metrics);

  router.get('/aircraft', flights.listAircraft);
  router.get('/airports', flights.searchAirports);

  router.get('/flightplans', flights.searchFlightPlans);
  router.post('/routes', flights.createRoute);
  router.get('/flightplans/:id', flights.getFlightPlan);
  router.get('/flightplans/:id/intelligence', flights.getRouteIntelligence);
  router.get('/flightplans/:id/traffic', flights.getTraffic);

  router.get('/flights/:provider/:flightId', flights.getLiveFlight);
  router.get('/flights/:provider/:flightId/track', flights.getFlightTrack);

  router.get('/fuel', flights.getFuelEstimate);
  router.get('/schedules/:callsign', flights.getSchedule);

  return router;
}
