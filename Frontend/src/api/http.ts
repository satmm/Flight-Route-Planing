import { config } from '../config/env';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type Query = Record<string, string | number | undefined>;

interface RequestOptions {
  method?: 'GET' | 'POST';
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(`${config.apiBaseUrl}${path}`, window.location.origin);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }
  return url.toString();
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const timeout = AbortSignal.timeout(options.timeoutMs ?? 20_000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error; // caller cancelled — propagate as-is
    if (timeout.aborted) throw new ApiError('The server took too long to respond.', 0);
    throw new ApiError('Cannot reach the flight intelligence API. Is the backend running?', 0);
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string; requestId?: string };
    throw new ApiError(payload.error ?? `Request failed (${response.status})`, response.status, payload.requestId);
  }
  return (await response.json()) as T;
}

export const isAbortError = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';
