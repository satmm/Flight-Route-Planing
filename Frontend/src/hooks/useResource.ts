import { DependencyList, useCallback, useEffect, useRef, useState } from 'react';
import { isAbortError } from '../api/http';

export interface ResourceState<T> {
  data: T | undefined;
  error: string | undefined;
  /** True only while there is no data yet (first load or after a key change). */
  loading: boolean;
  /** True while any request is in flight, including background refreshes. */
  refreshing: boolean;
  updatedAt: number | undefined;
  refetch: () => void;
}

interface Options {
  enabled?: boolean;
  /** Background refresh interval; paused while the tab is hidden. */
  refreshIntervalMs?: number;
  /** Keep showing the previous data while a new key loads (e.g. switching aircraft). */
  keepPreviousData?: boolean;
}

/**
 * Minimal data-fetching primitive: abortable, race-safe (stale responses are
 * dropped), optional polling. Deliberately small instead of pulling in a library.
 */
export function useResource<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
  { enabled = true, refreshIntervalMs, keepPreviousData = false }: Options = {},
): ResourceState<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number>();
  const [nonce, setNonce] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    if (!enabled) return;
    if (!keepPreviousData) setData(undefined);
    setError(undefined);

    let controller = new AbortController();
    let disposed = false;

    const load = () => {
      controller.abort();
      controller = new AbortController();
      const { signal } = controller;
      setRefreshing(true);
      fetcherRef
        .current(signal)
        .then((result) => {
          if (disposed || signal.aborted) return;
          setData(result);
          setError(undefined);
          setUpdatedAt(Date.now());
        })
        .catch((reason: unknown) => {
          if (disposed || isAbortError(reason) || signal.aborted) return;
          setError(reason instanceof Error ? reason.message : 'Something went wrong');
        })
        .finally(() => {
          if (!disposed && !signal.aborted) setRefreshing(false);
        });
    };

    load();
    const timer = refreshIntervalMs
      ? window.setInterval(() => {
          if (document.visibilityState === 'visible') load();
        }, refreshIntervalMs)
      : undefined;

    return () => {
      disposed = true;
      controller.abort();
      if (timer) window.clearInterval(timer);
    };
    // `deps` identify the resource; the fetcher itself is read through a ref.
  }, [...deps, enabled, refreshIntervalMs, nonce]);

  const refetch = useCallback(() => setNonce((value) => value + 1), []);

  return { data, error, loading: enabled && data === undefined && !error, refreshing, updatedAt, refetch };
}
