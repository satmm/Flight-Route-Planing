import { isAxiosError } from 'axios';

export interface RetryOptions {
  retries?: number;
  initialDelayMs?: number;
  shouldRetry?: (error: unknown) => boolean;
}

/** Retry only failures that can plausibly succeed on a second attempt. */
export function isTransientError(error: unknown): boolean {
  if (!isAxiosError(error)) return true;
  const status = error.response?.status;
  if (status === undefined) return true; // network error or timeout
  return status === 429 || status >= 500;
}

export async function retry<T>(operation: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const retries = options.retries ?? 2;
  const initialDelayMs = options.initialDelayMs ?? 300;
  const shouldRetry = options.shouldRetry ?? isTransientError;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === retries || !shouldRetry(error)) break;
      await new Promise((resolve) => setTimeout(resolve, initialDelayMs * 2 ** attempt));
    }
  }

  throw lastError;
}
