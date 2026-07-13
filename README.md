# Guised Up — Real Connections Feed

A social feed that ranks by **authenticity, relationship depth, semantic similarity, and time decay** — never by likes/engagement — plus natural-language semantic search. Full-stack take-home submission.

> **Stack note:** The brief specifies Laravel + Python. This submission implements the backend in **Node.js + Express + TypeScript** while preserving identical API contracts and database schema. The rationale (type-sharing across mobile + backend, embeddings behind a swappable interface, vectors kept in Postgres) is argued in `docs/TSD.md §0`.

**Verified working end-to-end:** Docker Postgres+pgvector → migrations → seed → REST API → Expo app (login → ranked feed → semantic search).

---

## Repository layout

```
guised-up-assessment/
├── docs/
│   └── TSD.md            # Technical Solution Document (Part A) — read this first
├── backend/              # Node + Express + TypeScript API (Part B)
│   ├── docker-compose.yml   # Postgres 16 + pgvector (port 5433)
│   ├── src/
│   │   ├── config/       # env (zod) + ranking weights
│   │   ├── db/           # drizzle schema, migrations, seed
│   │   ├── embeddings/   # swappable provider (mock | openai)
│   │   ├── ranking/      # pure scoring engine + authenticity
│   │   ├── middleware/   # auth, validate, error handler
│   │   └── modules/      # auth, posts, feed, search, interactions
│   └── ...
├── mobile/               # React Native (Expo SDK 54) app (Part C)
│   └── src/{api,store,components,features,navigation,theme,utils}
└── sql/
    └── queries.sql       # SQL challenge (Part D)
```

---

## 1. Backend

### Prerequisites
- Node.js ≥ 20
- **Docker Desktop** (provides Postgres + pgvector with zero manual install)

### Setup
```bash
cd backend
cp .env.example .env          # defaults already point at the Docker DB on :5433
npm install

docker compose up -d          # starts Postgres 16 + pgvector on host port 5433
npm run db:migrate            # creates the vector extension, tables, indexes, HNSW index
npm run db:seed               # 3 users, topical posts, embeddings, interactions
npm run dev                   # http://localhost:4000
```

> **Why Docker + port 5433?** The `pgvector/pgvector:pg16` image ships with the
> `vector` extension precompiled, so `CREATE EXTENSION vector` just works — a
> plain local Postgres install does not include it. The container maps host
> **5433 → 5432** to avoid clashing with any native Postgres you already run on
> 5432. `DATABASE_URL` in `.env` therefore uses port **5433**.
>
> Reset the database anytime with: `docker compose down -v && docker compose up -d`
> (the `-v` wipes the volume so credentials/schema reinitialize cleanly).

### Embeddings — no API key required
`EMBEDDING_PROVIDER=mock` (default) uses a deterministic hash→vector provider, so
the whole feed + search pipeline runs **without credits**. To use real embeddings,
set `EMBEDDING_PROVIDER=openai` and `OPENAI_API_KEY=...` — nothing else changes
(TSD §8.1).

### Seeded logins
| email | password |
|---|---|
| maya@example.com | password123 |
| leo@example.com | password123 |
| nina@example.com | password123 |

### API (all under `/api`, JWT via `Authorization: Bearer <token>`)
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | – | Liveness check (no `/api` prefix) |
| POST | `/api/auth/register` | – | Create account, returns `{ user, token }` |
| POST | `/api/auth/login` | – | Login, returns `{ user, token }` |
| POST | `/api/posts` | ✓ | Create post; auto-computes authenticity + embedding |
| GET | `/api/feed?page=1` | ✓ | Personalized ranked feed, 20/page |
| GET | `/api/search?q=...` | ✓ | Semantic search, top-10 by cosine |
| POST | `/api/interactions` | ✓ | Log `view` / `reply` / `reaction` |

> Note: every write route is `POST`. Opening a URL in a browser sends a `GET`, so
> `GET /api/auth/login` correctly returns 404 — test writes with a real POST.

### Quick smoke test (PowerShell)
```powershell
$login = Invoke-RestMethod -Uri http://localhost:4000/api/auth/login -Method Post `
  -ContentType 'application/json' `
  -Body '{"email":"maya@example.com","password":"password123"}'

Invoke-RestMethod -Uri "http://localhost:4000/api/feed?page=1" `
  -Headers @{ Authorization = "Bearer $($login.token)" }
```

### Quick smoke test (bash / curl)
```bash
TOKEN=$(curl -s localhost:4000/api/auth/login -H 'content-type: application/json' \
  -d '{"email":"maya@example.com","password":"password123"}' | jq -r .token)
curl -s "localhost:4000/api/feed?page=1"        -H "authorization: Bearer $TOKEN" | jq
curl -s "localhost:4000/api/search?q=funny%20travel%20stories" -H "authorization: Bearer $TOKEN" | jq
```

### Tests (Part B requirement — ≥3)
```bash
cd backend
npm test
```
Covers ranking math, authenticity scoring, auth (register/login/enumeration), post
creation (authenticity + embedding + atomic write), and search shaping. The pure
and service tests run **without a database** (repositories are mocked).

---

## 2. Mobile (Expo SDK 54)

```bash
cd mobile
npm install
npx expo start --clear
```

Open on an Android emulator, iOS simulator, or Expo Go. Log in with the seeded
demo account (`maya@example.com` / `password123`).

### API host per target (important)
`localhost` from a device/emulator points at the device, not your PC. The app
resolves the base URL automatically (`src/api/client.ts`):

| Run target | Base URL used |
|---|---|
| Android emulator | `http://10.0.2.2:4000/api` (auto) |
| iOS simulator / Expo web | `http://localhost:4000/api` (auto) |
| **Physical phone (Expo Go)** | set your PC's LAN IP in `app.json` |

For a physical phone, edit `mobile/app.json`:
```json
"extra": { "apiBaseUrl": "http://192.168.1.20:4000/api" }
```
Replace with your PC's IPv4 (`ipconfig`); phone and PC must share Wi-Fi.

### What the Feed Screen does
Login → Feed. The feed has a semantic search bar, infinite scroll, pull-to-refresh,
optimistic reactions, and dedicated loading / empty / error states. Reusable
`PostCard` / `Avatar` / `ReactionButton`; fully themed (no default RN styling).

---

## 3. SQL challenge
See `sql/queries.sql` (D1–D4). Queries are PostgreSQL and index-backed.
`:user_id` in D2 is a bind parameter — substitute a real UUID when running.

---

## 4. Mapping to the brief
| Part | Deliverable | Location |
|---|---|---|
| A | Technical Solution Document | `docs/TSD.md` |
| B | Backend API + vector search + migrations + tests | `backend/` |
| C | React Native Feed Screen | `mobile/` |
| D | Raw SQL queries | `sql/queries.sql` |

## 5. Tech stack
**Backend:** Node 20, Express, TypeScript, PostgreSQL 16 + pgvector, Drizzle ORM,
JWT, bcrypt, Zod, pino, Vitest.
**Mobile:** Expo SDK 54 (React Native 0.81, React 19), React Navigation v7,
TanStack Query, Axios, React Hook Form, Zustand.

## 6. What I'd do next (time permitting)
Refresh-token rotation, Redis-cached feed pages, an embedding outbox/worker,
hybrid (semantic + lexical) search, and per-signal ranking metrics. Full list in
`docs/TSD.md §14`.

## 7. AI tooling
Built with Claude as an agentic engineering partner — architecture decisions were
mine, implementation was AI-accelerated and reviewed. Details in `docs/TSD.md §15`.
```
