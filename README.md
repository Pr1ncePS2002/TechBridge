# Personal Finance Tracker

Full-stack finance app: track income/expense, categorise, get a dashboard
of charts, and ask an AI assistant where the money went.

Built end-to-end with role-based access (admin / user / read-only),
Redis-backed caching, rate-limited APIs, JWT auth with rotating refresh
tokens, and a Gemini-powered chat panel, packaged for Fly.io.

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
| Deploy   | Fly.io: backend app + frontend app + Postgres + Upstash Redis         |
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

## Deploying to Fly.io

The repo ships Dockerfiles for both Fly apps plus `fly.example.toml`
templates. Fly app names are globally unique, so copy each example to
`fly.toml` and set your own names before deploying.

1. Install and sign in to `flyctl`.

   ```bash
   fly auth login
   ```

2. Create a Postgres app and an Upstash Redis database in the same region
   you plan to run the apps. The examples use `bom`; choose another Fly
   region if it is closer to your users.

   ```bash
   fly postgres create --name tb-finance-db --region bom
   fly redis create --name tb-finance-redis --region bom
   ```

3. Prepare the backend Fly app.

   ```bash
   cd backend
   cp fly.example.toml fly.toml
   # edit fly.toml: add app = "your-unique-api-app"
   fly apps create your-unique-api-app
   fly postgres attach tb-finance-db --app your-unique-api-app
   ```

4. Set backend secrets. `fly postgres attach` injects `DATABASE_URL`; set
   `REDIS_URL` from the Redis create output or your Upstash dashboard.

   ```bash
   fly secrets set \
     REDIS_URL="redis://..." \
     JWT_ACCESS_SECRET="$(openssl rand -hex 32)" \
     JWT_REFRESH_SECRET="$(openssl rand -hex 32)" \
     FRONTEND_ORIGIN="https://your-unique-web-app.fly.dev" \
     --app your-unique-api-app
   ```

   Optional AI:

   ```bash
   fly secrets set GEMINI_API_KEY="..." --app your-unique-api-app
   ```

5. Deploy the backend. The Fly release command runs
   `npx prisma migrate deploy` once before the new Machines receive
   traffic.

   ```bash
   fly deploy --app your-unique-api-app
   ```

6. Prepare the frontend Fly app.

   ```bash
   cd ../frontend
   cp fly.example.toml fly.toml
   # edit fly.toml: add app = "your-unique-web-app"
   fly apps create your-unique-web-app
   ```

7. Deploy the frontend. `VITE_API_URL` is a Vite build-time value, so pass
   it as a build arg on every frontend deploy.

   ```bash
   fly deploy \
     --app your-unique-web-app \
     --build-arg VITE_API_URL=https://your-unique-api-app.fly.dev/api
   ```

8. Run the seed once after the backend is live.

   ```bash
   cd ../backend
   fly ssh console --app your-unique-api-app -C "npx prisma db seed"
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
