# Backend — Personal Finance Tracker API

Node 20 + Express + TypeScript + Prisma. Pino for logs, Zod for validation, Redis for caching, JWT for auth.

## Setup

```bash
cp .env.example .env       # adjust values if your local Postgres/Redis differ
npm install
npx prisma migrate dev     # applies migrations and generates the client
npx prisma db seed         # 3 demo users + ~80 transactions
npm run dev                # http://localhost:8080
```

## Scripts

| Script               | Purpose                                             |
| -------------------- | --------------------------------------------------- |
| `npm run dev`        | nodemon + ts-node, restart on save                  |
| `npm run build`      | compile to `dist/`                                  |
| `npm start`          | run compiled output                                 |
| `npm run typecheck`  | `tsc --noEmit`                                      |
| `npm run lint`       | eslint                                              |
| `npm test`           | jest + supertest, run sequentially (DB-bound)       |
| `npm run prisma:*`   | thin wrappers around the prisma CLI                 |

## Env vars

See [`.env.example`](./.env.example). On Fly.io, `fly postgres attach` injects `DATABASE_URL`; set `REDIS_URL` from Fly Redis / Upstash as a secret.

## API docs

Swagger UI is served at <http://localhost:8080/api/docs>.
