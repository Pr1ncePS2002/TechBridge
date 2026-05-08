# Architecture

Top-down: how requests flow, where state lives, what caches what.

## System diagram

```mermaid
flowchart LR
  subgraph Client
    FE[React + Vite SPA]
  end

  subgraph Edge[Railway edge]
    BE[Express API<br/>Node 20 + TS]
  end

  subgraph Data
    PG[(Postgres 16<br/>Prisma)]
    RD[(Redis 7)]
  end

  subgraph External
    GEM[Google Gemini<br/>2.0 Flash]
  end

  FE -- "HTTPS / Bearer JWT<br/>+ httpOnly refresh cookie" --> BE
  BE -- "SQL via Prisma" --> PG
  BE -- "cache-aside" --> RD
  BE -- "POST /generateContent<br/>(server-side, key never reaches client)" --> GEM
```

## Auth flow

Two tokens. The access JWT is short-lived (15 min) and travels in the
`Authorization` header. The refresh token is opaque, hashed in the DB, and
travels in an `httpOnly` cookie scoped to `/api/auth`. We rotate it on
every refresh and detect replay if an old hash comes back.

```mermaid
sequenceDiagram
  participant FE
  participant API
  participant DB

  FE->>API: POST /auth/login {email, password}
  API->>DB: SELECT + bcrypt.compare
  API->>DB: INSERT refresh_token (hash)
  API-->>FE: {accessToken} + Set-Cookie: tb_refresh

  Note over FE,API: ~15 min later, access JWT expires
  FE->>API: GET /transactions (Authorization: Bearer …)
  API-->>FE: 401

  FE->>API: POST /auth/refresh (cookie sent automatically)
  API->>DB: lookup hash, verify not revoked/expired
  API->>DB: revoke old + insert new (rotation)
  API-->>FE: {newAccessToken} + Set-Cookie: tb_refresh (new)

  FE->>API: GET /transactions (retry with new token)
  API-->>FE: 200
```

If a previously-rotated refresh token is replayed (presented after it was
revoked), the server treats it as compromise and revokes every active
refresh token for that user.

## Cache flow

Cache-aside on the four analytics endpoints, plus the categories list.
Mutation paths invalidate via `SCAN` (never `KEYS` — `KEYS` blocks the
single Redis thread and shows up as p99 spikes immediately).

```mermaid
flowchart TD
  A["GET /analytics/summary"] --> B{redis HIT?}
  B -- yes --> C["return cached JSON"]
  B -- no --> D["aggregate via Prisma groupBy"]
  D --> E["SET key EX 900"]
  E --> C

  M["POST/PATCH/DELETE /transactions"] --> N["mutate via Prisma"]
  N --> O["SCAN tb:analytics:*:userId:*"]
  O --> P["DEL matched keys"]
```

Key shapes:

```
tb:analytics:summary:{userId}:{YYYY-MM}
tb:analytics:by-category:{userId}:{YYYY-MM}
tb:analytics:monthly-trend:{userId}:{YYYY}
tb:analytics:income-vs-expense:{userId}:{YYYY}
tb:categories:user:{userId}
tb:ai:chat:{userId}:{sha256(question+today)[:24]}
```

TTLs: analytics 15 min, categories 1 h, AI 5 min.

## AI chat flow

Context-injection (not function-calling). For each request, the server
fetches a compact summary of the user's last 30 days plus this month's
totals, embeds it in the system prompt, and forwards the user's question
to Gemini. Answers are cached for 5 min keyed on
`sha256(userId + today + question)`.

```mermaid
sequenceDiagram
  participant FE
  participant API
  participant DB
  participant Cache as Redis
  participant GEM as Gemini

  FE->>API: POST /ai/chat {message}
  API->>Cache: GET tb:ai:chat:{userId}:{hash}
  alt hit
    Cache-->>API: cached answer
    API-->>FE: {answer, cached: true}
  else miss
    API->>DB: last 30 days + month totals + by-category
    API->>GEM: generateContent(system + user)
    GEM-->>API: text
    API->>Cache: SET (EX 300)
    API-->>FE: {answer, cached: false}
  end
```

Failure modes:

| Condition                        | Response                                       |
| -------------------------------- | ---------------------------------------------- |
| `GEMINI_API_KEY` missing         | 501 `AI_NOT_CONFIGURED`                        |
| Gemini 429 (quota)               | 503 `AI_UNAVAILABLE` (logged with status code) |
| Gemini 5xx or 8s timeout         | 503 / 504, generic message to client           |
| Prompt blocked by safety filter  | 400 `BAD_REQUEST` with the upstream reason      |

## Layering inside the backend

```
Express route   →   controller   →   service   →   Prisma / Redis
                       │              │
                       │              └─ business logic, validation,
                       │                 cache reads/writes
                       │
                       └─ thin: parse req, call service, send response
```

We deliberately skipped a separate "repository" layer. Prisma is the
abstraction; a thin pass-through repository would be tutorial-shaped
ceremony with no real benefit at this size.

## Why not …

- **Workspaces / shared types package** — adds hoisting and lockfile
  drama for a few dozen lines of shared DTOs. We duplicate them in
  `frontend/src/types/index.ts`; if the surface grew past a few hundred
  lines we'd revisit.
- **localStorage for the access token** — XSS-stealable. In-memory + an
  httpOnly refresh cookie is the standard split for SPAs that can't ship
  their own cookies for the access token.
- **Function calling for the AI feature** — Gemini's function-calling
  flow needs multi-turn round-trips and a tool schema. Context injection
  fits 95% of "what did I spend on X" questions, ships in one POST, and
  is far easier to read in a portfolio review.
- **Server-rendered React** — the API has to exist anyway, the SPA gives
  cleaner caching for static assets on Railway, and SSR's main payoff
  (SEO) doesn't apply to a behind-login app.
