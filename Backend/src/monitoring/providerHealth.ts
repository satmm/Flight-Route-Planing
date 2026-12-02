import { logger } from '../config/logger';

export type ProviderName = 'flightPlanDatabase' | 'openSkyAuth' | 'aviationstack';

/**
 * ok        — last call succeeded
 * degraded  — transient failure (network, 5xx); the fallback is serving, we keep retrying
 * disabled  — credential rejected / quota exhausted; we stop calling until `retryAfter`
 * unconfigured — no key set; the fallback is the normal path
 */
export type ProviderState = 'ok' | 'degraded' | 'disabled' | 'unconfigured';

interface ProviderHealth {
  state: ProviderState;
  reason?: string;
  since: string;
  retryAfter?: string;
}

const registry = new Map<ProviderName, ProviderHealth>();

export const providerHealth = {
  get(name: ProviderName, configured: boolean): ProviderHealth {
    if (!configured) return { state: 'unconfigured', since: new Date(0).toISOString() };
    return registry.get(name) ?? { state: 'ok', since: new Date().toISOString() };
  },

  /** Whether calls should be attempted right now (false while disabled and the cool-off hasn't passed). */
  isUsable(name: ProviderName): boolean {
    const health = registry.get(name);
    if (health?.state !== 'disabled') return true;
    return Boolean(health.retryAfter && Date.parse(health.retryAfter) <= Date.now());
  },

  success(name: ProviderName): void {
    const previous = registry.get(name);
    if (previous && previous.state !== 'ok') logger.info({ provider: name }, 'Provider recovered');
    registry.set(name, { state: 'ok', since: new Date().toISOString() });
  },

  degraded(name: ProviderName, reason: string): void {
    if (registry.get(name)?.state !== 'degraded') logger.warn({ provider: name, reason }, 'Provider degraded — using fallback');
    registry.set(name, { state: 'degraded', reason, since: new Date().toISOString() });
  },

  disable(name: ProviderName, reason: string, retryAfter: Date): void {
    logger.error({ provider: name, reason, retryAfter }, 'Provider disabled — check its API key / plan');
    registry.set(name, { state: 'disabled', reason, since: new Date().toISOString(), retryAfter: retryAfter.toISOString() });
  },
};
