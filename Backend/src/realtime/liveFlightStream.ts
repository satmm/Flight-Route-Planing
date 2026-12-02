import { IncomingMessage } from 'node:http';
import { WebSocket } from 'ws';
import { logger } from '../config/logger';
import { liveFlightStreamSchema } from '../http/schemas';
import { metrics } from '../monitoring/metrics';
import { FlightService } from '../services/flightService';

export const LIVE_FLIGHT_PATH = /^\/ws\/flights\/([^/]+)\/([^/]+)\/live$/;

type StreamMessage =
  | ({ type: 'live-flight' } & Awaited<ReturnType<FlightService['getLiveFlight']>>)
  | { type: 'live-flight-error'; message: string };

/**
 * Pushes a fresh position for one aircraft every `intervalMs`.
 * Transient provider failures are reported to the client but keep the stream open.
 */
export function handleLiveFlightConnection(client: WebSocket, request: IncomingMessage, url: URL, service: FlightService): void {
  metrics.recordWebSocketConnect();
  const match = url.pathname.match(LIVE_FLIGHT_PATH);
  const parsed = liveFlightStreamSchema.safeParse({
    params: { provider: match?.[1], flightId: match?.[2] },
    query: Object.fromEntries(url.searchParams.entries()),
  });

  let timer: NodeJS.Timeout | undefined;
  let alive = true;

  const send = (message: StreamMessage) => {
    if (client.readyState !== WebSocket.OPEN) return;
    client.send(JSON.stringify(message));
    metrics.recordWebSocketMessage();
  };

  client.on('close', () => {
    alive = false;
    if (timer) clearInterval(timer);
    metrics.recordWebSocketDisconnect();
  });

  if (!parsed.success) {
    send({ type: 'live-flight-error', message: 'Invalid live flight stream parameters' });
    client.close(1008, 'invalid-parameters');
    return;
  }

  const { params, query } = parsed.data;
  const tick = async () => {
    try {
      const detail = await service.getLiveFlight(params.provider, params.flightId, query.routeId);
      if (alive) send({ type: 'live-flight', ...detail });
    } catch (error) {
      logger.debug({ err: error, requestId: request.id, flightId: params.flightId }, 'Live flight update failed');
      send({ type: 'live-flight-error', message: 'Position temporarily unavailable' });
    }
  };

  void tick();
  timer = setInterval(() => void tick(), query.intervalMs);
}
