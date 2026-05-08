# Frontend — Personal Finance Tracker

Vite + React 18 + TypeScript + Tailwind + shadcn/ui. TanStack Query for server state, Recharts for charts.

## Setup

```bash
cp .env.example .env       # adjust VITE_API_URL if backend isn't on :8080
npm install
npm run dev                # http://localhost:5173
```

The dev server proxies `/api` to `http://localhost:8080`, so components can call the API without worrying about CORS in dev.

## Scripts

| Script              | Purpose                                        |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Vite dev server                                |
| `npm run build`     | typecheck + production bundle                  |
| `npm run preview`   | serve the built bundle locally                 |
| `npm run typecheck` | `tsc --noEmit`                                 |
| `npm run lint`      | eslint                                         |
| `npm test`          | vitest + RTL                                   |

## Env vars

| Name           | Description                                              |
| -------------- | -------------------------------------------------------- |
| `VITE_API_URL` | Base URL of the backend API (must include `/api` suffix) |

## shadcn components

`components.json` is configured. Add components with:

```bash
npx shadcn@latest add button input dialog table
```
