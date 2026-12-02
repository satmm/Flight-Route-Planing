# RouteIQ — Flight Navigation Intelligence

Aviation route planning dashboard: pick two airports and an aircraft, get candidate
routes, live METAR weather along the route, corridor traffic from ADS-B, fuel/CO₂ and
block-time estimates, and an explainable **GO / CAUTION / NO-GO** decision.

| | |
|---|---|
| **Frontend** | React 18 · Vite · TypeScript · MUI 7 · Leaflet |
| **Backend** | Node 22 · Express · `ws` · Zod · Pino |
| **Runs without any API key** | every external provider has a fallback |

---

## Quick start

```sh
# Terminal 1 — API on http://localhost:5000
cd Backend
npm install
npm run dev

# Terminal 2 — app on http://localhost:5173
cd Frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` and `/ws` to the backend, so no CORS or `.env`
setup is needed for local development.

**Docker:** `docker compose up --build` → app on <http://localhost:8080>
(nginx serves the SPA and proxies the API/WebSocket to the backend container).

### Deploying to Vercel

Vercel hosts this as **two projects from the same repo**:

| Project | Root Directory | Environment variables |
|---|---|---|
| API | `Backend` | `CORS_ORIGINS=https://<frontend>.vercel.app` · optional keys (`AVIATIONSTACK_API_KEY`, …) |
| Web | `Frontend` | `VITE_API_BASE_URL=https://<api>.vercel.app/api` |

- `Backend/vercel.json` runs the Express app as one serverless function (`Backend/api/index.ts`)
  (the airport database is a bundled JSON module, so no extra file config is needed).
- `Frontend/vercel.json` rewrites every path to `index.html`, so deep links like
  `/flight/VIDP-VOBL` work.
- Vercel cannot hold WebSockets, so live aircraft tracking automatically uses 10-second
  REST polling when the API is on `*.vercel.app`. Use Docker (or any long-running Node host)
  for true streaming.
- `VITE_*` variables are baked in at build time: redeploy the web project after changing them.

---

## API keys

All optional. Copy `Backend/.env.example` to `Backend/.env` and fill in what you have.

| Key | Without it | With it | Get one |
|---|---|---|---|
| `FLIGHT_PLAN_DB_API_KEY` | Routes are generated great-circle paths with synthetic waypoints | Real published IFR routes with named fixes/VORs | Free — [flightplandatabase.com](https://flightplandatabase.com) → Settings → API |
| `OPENSKY_CLIENT_ID` + `OPENSKY_CLIENT_SECRET` | Anonymous OpenSky (low daily quota), then ADSB.lol | ~10× higher OpenSky quota | Free — [opensky-network.org](https://opensky-network.org) → Account → API client |

Keyless providers already in use: aviationweather.gov (METARs), Open-Meteo (enroute
weather/wind), ADSB.lol (traffic fallback), Esri Canvas basemaps (map tiles).
Sunrise/sunset is computed locally.

The badge in the top bar shows which sources are live; hover it for details.
`GET /api/providers` returns the same information.

---

## Architecture

```
Frontend (React)                         Backend (Express + ws)
────────────────                         ──────────────────────
features/route-search  ─┐                http/        routes · controllers · zod schemas
features/flight-detail ─┼─ api/ ──REST──▶ services/    FlightService (orchestration)
hooks/useLiveFlight ────┘     └──WS────▶ realtime/    live-flight stream
components/ui (design system)            domain/      pure rules: flight category, risk, GO/NO-GO
theme/ (tokens → MUI + CSS vars)         providers/   FlightPlanDB · METAR · Open-Meteo · OpenSky · ADSB.lol
                                         repositories/ airport DB (bundled CSV, indexed in memory)
                                         lib/         cache (TTL + request coalescing) · geo · solar · retry
```

**Principles**

- **Backend-for-frontend.** The browser talks only to our API. Weather, daylight and
  traffic are aggregated server-side, cached, and returned as one typed payload.
- **Graceful degradation.** Each provider chain ends in a deterministic fallback, so the
  UI never renders empty because a third party is down or a key is missing.
- **Pure domain core.** `Backend/src/domain/flightRules.ts` (FAA flight categories,
  convective detection, risk scoring, decision + reasons) has no I/O and is unit tested.
- **Composition root.** `Backend/src/container.ts` is the only place that wires concrete
  implementations; swapping the in-memory cache for Redis is a one-line change.
- **Contracts.** `Backend/src/domain/types.ts` ⇄ `Frontend/src/api/types.ts`.

### REST API (`/api`)

| Method | Path | Notes |
|---|---|---|
| GET | `/health` · `/providers` · `/metrics` | ops endpoints |
| GET | `/aircraft` | performance catalog used for fuel/time |
| GET | `/airports?q=` | ranked search: ICAO/IATA exact → prefix → contains |
| GET | `/flightplans?fromICAO=&toICAO=` | candidate routes |
| POST | `/routes` | `{ fromICAO, toICAO }` → best route detail |
| GET | `/flightplans/:id` | route with nodes |
| GET | `/flightplans/:id/intelligence?aircraft=` | weather, fuel, daylight, decision |
| GET | `/flightplans/:id/traffic` | aircraft near the corridor |
| GET | `/flights/:provider/:id?routeId=` | single aircraft + progress along route |
| GET | `/fuel?aircraft=&distance=` | fuel/CO₂ estimate |

**WebSocket:** `/ws/flights/:provider/:flightId/live?routeId=` pushes a position every
10 s. The client falls back to REST polling if the socket can't be established.

---

## Scripts

| Backend | |
|---|---|
| `npm run dev` | watch mode (tsx) |
| `npm test` | unit tests (node:test) |
| `npm run typecheck` / `build` / `start` | |

| Frontend | |
|---|---|
| `npm run dev` | Vite with API proxy |
| `npm run typecheck` / `build` / `preview` | |

CI (`.github/workflows/ci.yml`) typechecks, tests and builds both apps, then builds the
Docker images.

> Planning and educational use only — not for navigation.
