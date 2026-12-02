import { useEffect, useState } from 'react';
import { flightApi } from '../api/flightApi';
import { isAbortError } from '../api/http';
import { openLiveFlightSocket } from '../api/liveFlightSocket';
import { LiveFlightDetail, LiveFlightProvider } from '../api/types';
import { config } from '../config/env';

export type LiveLinkStatus = 'idle' | 'connecting' | 'live' | 'polling' | 'offline';

const MAX_RECONNECTS = 4;
const BACKOFF_BASE_MS = 1000;

/**
 * Streams one aircraft over WebSocket; after repeated socket failures it degrades
 * to REST polling so the panel keeps updating behind restrictive proxies.
 */
export function useLiveFlight(provider: LiveFlightProvider | undefined, flightId: string | undefined, routeId: string) {
  const [detail, setDetail] = useState<LiveFlightDetail>();
  const [status, setStatus] = useState<LiveLinkStatus>('idle');

  useEffect(() => {
    setDetail(undefined);
    if (!provider || !flightId || provider === 'mock') {
      setStatus('idle');
      return;
    }

    let stopped = false;
    let socket: WebSocket | undefined;
    let reconnects = 0;
    let reconnectTimer: number | undefined;
    let pollTimer: number | undefined;
    const pollController = new AbortController();

    const startPolling = () => {
      if (pollTimer || stopped) return;
      setStatus('polling');
      const poll = () =>
        flightApi
          .getLiveFlight(provider, flightId, routeId, { signal: pollController.signal })
          .then((next) => !stopped && setDetail(next))
          .catch((error) => !stopped && !isAbortError(error) && setStatus('offline'));
      void poll();
      pollTimer = window.setInterval(() => void poll(), config.polling.liveFlightMs);
    };

    const connect = () => {
      if (stopped) return;
      setStatus('connecting');
      socket = openLiveFlightSocket(provider, flightId, routeId, {
        onFrame: (next) => {
          reconnects = 0;
          setDetail(next);
          setStatus('live');
        },
        onProviderError: () => setStatus((current) => (current === 'live' ? 'live' : 'connecting')),
        onClose: () => {
          if (stopped) return;
          reconnects += 1;
          if (reconnects > MAX_RECONNECTS) {
            startPolling();
            return;
          }
          reconnectTimer = window.setTimeout(connect, BACKOFF_BASE_MS * 2 ** (reconnects - 1));
        },
      });
    };

    if (config.liveWsEnabled) connect();
    else startPolling();

    return () => {
      stopped = true;
      pollController.abort();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pollTimer) window.clearInterval(pollTimer);
      socket?.close(1000, 'unsubscribe');
    };
  }, [provider, flightId, routeId]);

  return { detail, status };
}
