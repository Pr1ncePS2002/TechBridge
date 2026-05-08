# Personal Finance Tracker

A full-stack personal finance app with role-based access, dashboard analytics, Redis-backed caching, and a Gemini-powered insights chat. Built as a portfolio piece — production patterns end-to-end.

> **Status:** under active development. See [`docs/architecture.md`](./docs/architecture.md) for diagrams.

---

## Stack

| Layer    | Choice                                      |
| -------- | ------------------------------------------- |
| Frontend | React 18, Vite, TypeScript, Tailwind, shadcn/ui, Recharts, TanStack Query |
| Backend  | Node 20, Express, TypeScript, Prisma, Pino, Zod |
| Database | PostgreSQL 16                                |
| Cache    | Redis 7                                      |
| AI       | Google Gemini 2.0 Flash (free tier)          |
| Deploy   | Railway (backend service + frontend static + Postgres + Redis add-ons) |

---

## Demo credentials

| Role       | Email                | Password    |
| ---------- | -------------------- | ----------- |
| Admin      | admin@demo.com       | Demo@1234   |
| User       | user@demo.com        | Demo@1234   |
| Read-only  | readonly@demo.com    | Demo@1234   |

The seed script creates ~80 sample transactions over 6 months on the `user@demo.com` account so the dashboard charts have real data to render.

---

## Quickstart (local)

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
npm run dev          # http://localhost:8080

# 3. Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev          # http://localhost:5173
```

Then open http://localhost:5173 and sign in with one of the demo accounts above.

API docs (Swagger UI): <http://localhost:8080/api/docs>

---

## Repository layout

```
backend/    Node + Express API, Prisma schema, tests
frontend/   Vite + React app, Tailwind, shadcn components
docs/       Architecture diagrams, API notes, screenshots
```

See [`backend/README.md`](./backend/README.md) and [`frontend/README.md`](./frontend/README.md) for app-specific commands and env vars.

---

## License

MIT.
