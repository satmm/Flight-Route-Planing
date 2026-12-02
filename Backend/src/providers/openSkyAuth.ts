import axios, { isAxiosError } from 'axios';
import { env, features } from '../config/env';
import { logger } from '../config/logger';
import { providerHealth } from '../monitoring/providerHealth';

/**
 * OAuth2 client-credentials token cache for the OpenSky REST API.
 * Anonymous access still works (with much lower rate limits) when no client is configured.
 */
export class OpenSkyTokenProvider {
  private token?: { value: string; expiresAt: number };
  private pending?: Promise<string | undefined>;

  async getToken(): Promise<string | undefined> {
    if (!features.openSkyAuthenticated || !providerHealth.isUsable('openSkyAuth')) return undefined;
    if (this.token && this.token.expiresAt > Date.now() + 30_000) return this.token.value;
    this.pending ??= this.fetchToken().finally(() => {
      this.pending = undefined;
    });
    return this.pending;
  }

  private async fetchToken(): Promise<string | undefined> {
    try {
      const response = await axios.post(
        env.OPENSKY_AUTH_URL,
        new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: env.OPENSKY_CLIENT_ID ?? '',
          client_secret: env.OPENSKY_CLIENT_SECRET ?? '',
        }),
        { timeout: 5000, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
      );
      const value = String(response.data.access_token);
      const expiresIn = Number(response.data.expires_in ?? 1800);
      this.token = { value, expiresAt: Date.now() + expiresIn * 1000 };
      providerHealth.success('openSkyAuth');
      return value;
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (status === 400 || status === 401) providerHealth.disable('openSkyAuth', 'Client credentials rejected', new Date(Date.now() + 3_600_000));
      else providerHealth.degraded('openSkyAuth', 'Token endpoint unreachable');
      logger.warn({ err: error }, 'OpenSky token request failed; continuing anonymously');
      return undefined;
    }
  }
}
