/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** REST base. Defaults to same-origin `/api` (Vite proxy in dev, nginx in Docker). */
  readonly VITE_API_BASE_URL?: string;
  /** WebSocket base. Defaults to the current origin with ws(s):// */
  readonly VITE_WS_BASE_URL?: string;
  /** Set to "false" for hosts that cannot upgrade WebSockets (e.g. serverless); falls back to polling. */
  readonly VITE_LIVE_WS_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
