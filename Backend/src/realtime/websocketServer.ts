import { Server as HttpServer, IncomingMessage } from 'node:http';
import { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import { corsOrigins, env } from '../config/env';
import { logger } from '../config/logger';
import { FlightService } from '../services/flightService';
import { LIVE_FLIGHT_PATH, handleLiveFlightConnection } from './liveFlightStream';

const HEARTBEAT_MS = 30_000;

/**
 * One upgrade listener for every realtime channel. Unknown paths and disallowed
 * origins are rejected explicitly instead of leaving the socket dangling.
 */
export function attachWebSocketServer(server: HttpServer, service: FlightService): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const liveness = new WeakMap<WebSocket, boolean>();

  server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(request.url ?? '/', 'http://localhost');

    if (!isOriginAllowed(request.headers.origin)) {
      reject(socket, 403, 'Forbidden');
      return;
    }
    if (!LIVE_FLIGHT_PATH.test(url.pathname)) {
      reject(socket, 404, 'Not Found');
      return;
    }

    wss.handleUpgrade(request, socket, head, (client) => {
      liveness.set(client, true);
      client.on('pong', () => liveness.set(client, true));
      handleLiveFlightConnection(client, request, url, service);
    });
  });

  // Drop half-open connections (e.g. a laptop that went to sleep).
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (!liveness.get(client)) {
        client.terminate();
        continue;
      }
      liveness.set(client, false);
      client.ping();
    }
  }, HEARTBEAT_MS);
  wss.on('close', () => clearInterval(heartbeat));

  return wss;
}

function isOriginAllowed(origin: string | undefined): boolean {
  // Non-browser clients send no Origin; same-origin proxies (Vite, nginx) forward the app origin.
  if (!origin || env.NODE_ENV === 'development') return true;
  return corsOrigins.includes(origin);
}

function reject(socket: Duplex, status: number, message: string): void {
  logger.debug({ status }, 'Rejected WebSocket upgrade');
  socket.write(`HTTP/1.1 ${status} ${message}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
}
