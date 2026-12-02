/**
 * Vercel serverless entry point. Vercel cannot hold WebSocket connections, so
 * only the REST API is served here; the frontend falls back to polling for live
 * aircraft. Docker / `npm start` use src/server.ts (REST + WebSocket) instead.
 *
 * The container is created once per function instance and reused across
 * invocations, so the in-memory cache and airport index survive warm starts.
 */
import { createApp } from '../src/app';
import { createContainer } from '../src/container';

export default createApp(createContainer());
