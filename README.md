# Personal Finance Tracker

Full-stack finance app: track income/expense, categorise, get a dashboard
of charts, and ask an AI assistant where the money went.

Built end-to-end with role-based access (admin / user / read-only),
Redis-backed caching, rate-limited APIs, JWT auth with rotating refresh
tokens, and a Gemini-powered chat panel — deployed on Railway.

> The repo's a portfolio piece, so it's documented and tested as if a
> reviewer was about to spend ten minutes in it. Architecture diagrams
> live in [`docs/architecture.md`](docs/architecture.md), API examples
> in [`docs/api.md`](docs/api.md).

---

## Tech

| Layer    | Choice                                                                |
| -------- | --------------------------------------------------------------------- |
| Frontend | React 18 · Vite · TypeScript · Tailwind · shadcn/ui · Recharts · TanStack Query |
| Backend  | Node 20 · Express · TypeScript · Prisma · Pino · Zod · ioredis        |
| Database | PostgreSQL 16                                                         |
| Cache    | Redis 7                                                               |
| AI       | Google Gemini 2.0 Flash (free tier)                                   |
| Deploy   | Railway: backend service + frontend static + Postgres + Redis add-ons |
| CI       | GitHub Actions (lint + typecheck + tests on PR)                       |

---

## Demo credentials

| Role      | Email             | Password    |
| --------- | ----------------- | ----------- |
| Admin     | admin@demo.com    | Demo@1234   |
| User      | user@demo.com     | Demo@1234   |
| Read-only | readonly@demo.com | Demo@1234   |

The seed script populates `user@demo.com` with ~80 sample transactions
across the past six months so the dashboard charts have real data to
render. The PRNG is seeded — running `prisma db seed` again produces the
same shapes.

---

## Highlights worth a closer look

- **Auth** — short-lived access JWT (15 min, in-memory on the client) plus
  rotating opaque refresh tokens stored as SHA-256 hashes in Postgres,
  delivered as `httpOnly; Secure; SameSite=Strict` cookies. Replay of a
  rotated token nukes every active session for that user.
  See `backend/src/services/auth.service.ts`.
- **RBAC** — three roles enforced server-side. Read-only users pass
  `requireAuth` on every endpoint and are stopped at `requireRoles()`
  on every mutation. The frontend mirrors the rule for UX (disabled
  buttons + tooltips), but the server is the source of truth.
  See `backend/src/middleware/rbac.middleware.ts`.
- **Caching** — cache-aside on analytics (15 min) and the category list
  (1 h). Mutation paths invalidate via Redis `SCAN` patterns, never
  `KEYS` (which blocks Redis's single thread and shows up as p99 spikes).
  See `backend/src/services/cache.service.ts`.
- **Aggregations** — analytics run as single SQL each. `groupBy` for
  the simple ones, `$queryRaw` (parameterised) with `date_trunc` and
  filter aggregates for monthly trends — composing in JS would defeat
  the indexes. See `backend/src/services/analytics.service.ts`.
- **Money** — every amount is `Decimal(12, 2)` end-to-end. The Zod
  input rejects `>2dp` so the precision contract is enforced before
  storage. No `Float`. Anywhere.
- **Rate limits** — five buckets per the spec, keyed per-user when
  authenticated so a coffee-shop NAT doesn't share quota across patrons.
  See `backend/src/middleware/rateLimit.middleware.ts`.
- **AI chat** — `POST /api/ai/chat` builds a compact summary of the
  user's last 30 days, injects it as a system prompt, and forwards the
  question to Gemini. 5-min cache, 8-second timeout, 501 if no API key
  is configured (so the app boots fine without one).
  See `backend/src/services/ai.service.ts`.
- **Frontend perf** — every page is `React.lazy`'d (Recharts alone is
  ~80 KB), the transactions list is virtualised via
  `@tanstack/react-virtual`, and React Query single-flights the auth
  refresh so a burst of 401s doesn't rotate the refresh token N times.

---

## Local dev

Requires Node 20, npm, Docker.

```bash
# 1. Postgres + Redis
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev          # http://localhost:8080  +  /api/docs

# 3. Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev          # http://localhost:5173
```

Sign in with one of the demo accounts above.

API docs (Swagger UI): http://localhost:8080/api/docs

---

## Tests

```bash
# backend (jest + supertest, hits docker-compose Postgres + Redis)
cd backend && npm test

# frontend (vitest + React Testing Library, jsdom)
cd frontend && npm test
```

GitHub Actions runs both on PR and on push to `main`.

---

## Deploying to Railway

The repo ships everything Railway needs:

- `backend/nixpacks.toml` builds the API and runs `prisma migrate deploy`
  in the release phase (idempotent, runs once before traffic switches).
- `frontend/nixpacks.toml` builds the SPA and serves `dist/` with `serve`.
- `railway.json` in each app sets the health check / start command.

Create a Railway project, add a Postgres and a Redis add-on, then create
two services:

1. **backend** — root `backend/`. Set env vars per `backend/.env.example`
   (Railway injects `DATABASE_URL` and `REDIS_URL` from the add-ons; you
   provide `JWT_*`, `FRONTEND_ORIGIN`, optionally `GEMINI_API_KEY`).
   - `NODE_ENV=production` — flips the refresh cookie to
     `Secure; SameSite=None` so it survives the cross-site round-trip
     between the two Railway sub-domains (each `*.up.railway.app`
     subdomain is its own registrable domain per the public suffix list,
     so siblings count as cross-site).
   - `FRONTEND_ORIGIN` accepts a comma-separated list — useful when you
     attach a custom domain alongside the default Railway URL, e.g.
     `https://tb-frontend.up.railway.app,https://finance.example.com`.
   - `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` — generate fresh with
     `openssl rand -hex 32`. Must be ≥32 chars or boot fails.
2. **frontend** — root `frontend/`. Set `VITE_API_URL` to the backend's
   public URL plus `/api`. Vite inlines this at build time, so it must
   be set **before** the first build.

After the backend's first deploy, run the seed once:

```bash
railway run --service backend npx prisma db seed
```

---

## Repository layout

```
backend/      Node + Express API, Prisma schema, jest + supertest tests
frontend/    Vite + React app, vitest tests
docs/         Architecture + API notes, screenshot drop folder
.github/      CI workflows
docker-compose.yml   Postgres + Redis for local dev
```

App-specific docs:
[backend/README.md](backend/README.md) ·
[frontend/README.md](frontend/README.md)

---

## License

MIT.
