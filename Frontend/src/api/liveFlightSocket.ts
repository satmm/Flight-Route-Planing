import { config } from '../config/env';
import { LiveFlightDetail, LiveFlightProvider } from './types';

type ServerMessage = ({ type: 'live-flight' } & LiveFlightDetail) | { type: 'live-flight-error'; message: string };

export interface LiveFlightSocketHandlers {
  onFrame: (detail: LiveFlightDetail) => void;
  onProviderError: (message: string) => void;
  onClose: (event: CloseEvent) => void;
}

export function openLiveFlightSocket(
  provider: LiveFlightProvider,
  flightId: string,
  routeId: string | undefined,
  handlers: LiveFlightSocketHandlers,
): WebSocket {
  const url = new URL(`${config.wsBaseUrl}/ws/flights/${provider}/${encodeURIComponent(flightId)}/live`);
  if (routeId) url.searchParams.set('routeId', routeId);
  url.searchParams.set('intervalMs', String(config.polling.liveFlightMs));

  const socket = new WebSocket(url);
  socket.addEventListener('message', (event) => {
    let message: ServerMessage;
    try {
      message = JSON.parse(String(event.data)) as ServerMessage;
    } catch {
      return;
    }
    if (message.type === 'live-flight') handlers.onFrame(message);
    else handlers.onProviderError(message.message);
  });
  socket.addEventListener('close', handlers.onClose);
  return socket;
}
