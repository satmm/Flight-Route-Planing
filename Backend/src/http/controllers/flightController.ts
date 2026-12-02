import { FlightService } from '../../services/flightService';
import { endpoint } from '../endpoint';
import {
  airportSearchSchema,
  createRouteSchema,
  flightPlanSchema,
  flightTrackSchema,
  fuelSchema,
  liveFlightSchema,
  routeIntelligenceSchema,
  scheduleSchema,
  searchFlightPlansSchema,
  trafficSchema,
} from '../schemas';

/** Thin transport adapter: HTTP in, FlightService call, JSON out. */
export function createFlightController(service: FlightService) {
  return {
    listAircraft: endpoint(() => service.listAircraft()),

    searchAirports: endpoint(airportSearchSchema, ({ query }) => service.searchAirports(query.q, query.limit)),

    searchFlightPlans: endpoint(searchFlightPlansSchema, ({ query }) =>
      service.searchFlightPlans(query.fromICAO, query.toICAO, query.limit),
    ),

    createRoute: endpoint(createRouteSchema, async ({ body }, _req, res) => {
      res.status(201);
      return service.createRoute(body.fromICAO, body.toICAO);
    }),

    getFlightPlan: endpoint(flightPlanSchema, ({ params }) => service.getFlightPlan(params.id)),

    getRouteIntelligence: endpoint(routeIntelligenceSchema, ({ params, query }) =>
      service.getRouteIntelligence(params.id, query.aircraft, query.departIn),
    ),

    getTraffic: endpoint(trafficSchema, ({ params, query }) =>
      service.getActiveFlightsNearRoute(params.id, query.radiusKm, query.limit),
    ),

    getLiveFlight: endpoint(liveFlightSchema, ({ params, query }) =>
      service.getLiveFlight(params.provider, params.flightId, query.routeId),
    ),

    getFlightTrack: endpoint(flightTrackSchema, ({ params }) => service.getFlightTrack(params.provider, params.flightId)),

    getSchedule: endpoint(scheduleSchema, ({ params }) => service.getSchedule(params.callsign)),

    getFuelEstimate: endpoint(fuelSchema, ({ query }) => service.getFuelEstimate(query.aircraft, query.distance)),
  };
}
