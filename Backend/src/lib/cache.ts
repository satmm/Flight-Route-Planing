import { metrics } from '../monitoring/metrics';

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

/**
 * In-process TTL cache with request coalescing: concurrent callers for the same
 * key share one upstream request instead of stampeding the provider.
 * Replace with Redis behind the same interface when running multiple instances.
 */
export class MemoryCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();

  constructor(private readonly maxEntries = 5_000) {}

  get<T>(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry || entry.expiresAt < Date.now()) {
      if (entry) this.store.delete(key);
      metrics.recordCacheMiss();
      return undefined;
    }
    metrics.recordCacheHit();
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlSeconds: number): void {
    if (this.store.size >= this.maxEntries) this.evict();
    this.store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    metrics.recordCacheWrite();
  }

  size(): number {
    return this.store.size;
  }

  wrap<T>(key: string, ttlSeconds: number, factory: () => Promise<T>): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== undefined) return Promise.resolve(cached);

    const pending = this.inflight.get(key);
    if (pending) return pending as Promise<T>;

    const request = factory()
      .then((value) => {
        this.set(key, value, ttlSeconds);
        return value;
      })
      .finally(() => this.inflight.delete(key));

    this.inflight.set(key, request);
    return request;
  }

  private evict(): void {
    const now = Date.now();
    for (const [key, entry] of this.store) {
      if (entry.expiresAt < now) this.store.delete(key);
    }
    // Still near capacity: drop the oldest insertions (Map keeps insertion order).
    let overflow = this.store.size - Math.floor(this.maxEntries * 0.9);
    for (const key of this.store.keys()) {
      if (overflow-- <= 0) break;
      this.store.delete(key);
    }
  }
}

export const cache = new MemoryCache();
