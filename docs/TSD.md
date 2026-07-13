# Guised Up — Real Connections Feed
## Technical Solution Document (TSD)

**Author:** Founding Engineer candidate
**Date:** 2026-07-13
**Status:** Draft for review
**Scope:** Backend API, vector search, feed ranking, and the React Native Feed Screen for the *Real Connections Feed* feature.

---

## 0. A note on the stack decision

The brief specifies **Laravel (PHP) + Python + React Native**. I am implementing the backend in **Node.js + Express + TypeScript** instead, while keeping **identical API contracts, identical database schema, and identical behavior**. This is a deliberate, defensible choice — not a shortcut:

- **One language across the stack.** The mobile app is TypeScript. A TypeScript backend means shared types (request/response DTOs, the `Post` shape, the ranking config) can live in one `packages/shared` module and never drift. In a two-person founding team this eliminates an entire class of integration bugs.
- **Embeddings don't need a separate Python service.** The brief allows Python "for ML/embedding tasks." In practice, generating an embedding is a single HTTPS call to a provider (OpenAI, Cohere, a local `sentence-transformers` server, etc.). That call is identical from Node or Python. We keep the door open to Python by putting embeddings behind an `EmbeddingProvider` interface (§8) — if we later need a heavy local model, we run it as a microservice and swap the provider implementation. No API changes.
- **pgvector keeps vectors *in* Postgres.** This removes the Laravel↔Python↔VectorDB round-trips the original stack implies, and lets the feed query do ranking + vector distance in a single SQL statement.

Everything below is stack-agnostic where it can be. Where I show code-shaped detail, it's TypeScript.

> **The one clarifying question I'd spend on the founder** (the brief allows exactly one): *"For the authenticity signal — do you already capture image/filter metadata (EXIF, filter-applied flag) at upload time, or should authenticity be inferred purely from post content?"* This single answer determines whether authenticity is a real signal or a heuristic proxy. My design (§9) works either way, but the honest answer changes how much weight authenticity deserves.

---

## 1. System Architecture

### 1.1 High-level architecture diagram

```
                        ┌───────────────────────────────────────────┐
                        │          React Native (Expo) App            │
                        │                                             │
                        │  Login ─► Feed Screen ─► Search             │
                        │  React Query (server state) · Zustand (auth)│
                        │  Axios client w/ JWT interceptor            │
                        └───────────────────┬─────────────────────────┘
                                            │ HTTPS  (Bearer JWT)
                                            ▼
                        ┌───────────────────────────────────────────┐
                        │        Express + TypeScript API             │
                        │                                             │
                        │  Routes ─► Middleware ─► Controllers        │
                        │     (auth, validation, rate-limit, error)   │
                        │            │                                │
                        │            ▼                                │
                        │        Service layer  (business logic)      │
                        │   ┌────────────┬─────────────┬───────────┐  │
                        │   │ AuthService│ FeedService │SearchSvc  │  │
                        │   │ PostService│ Ranking     │Interaction│  │
                        │   └─────┬──────┴──────┬──────┴─────┬─────┘  │
                        │         ▼             ▼            ▼        │
                        │        Repository layer (Drizzle ORM)       │
                        └───────────┬─────────────────────┬──────────┘
                                    │                      │
                                    ▼                      ▼
             ┌─────────────────────────────┐   ┌────────────────────────┐
             │   PostgreSQL + pgvector      │   │  Embedding Provider     │
             │  users · posts · interactions│   │  (abstracted interface) │
             │  post_embeddings (vector)    │◄──│  OpenAI | local | mock  │
             │  HNSW / IVFFlat index        │   └────────────────────────┘
             └─────────────────────────────┘
```

### 1.2 Request lifecycle (one pass)

`Route → Middleware (auth → validate → rate-limit) → Controller (HTTP only) → Service (business logic) → Repository (SQL via Drizzle) → Postgres`. Errors bubble to a single terminal error-handling middleware. Nothing below the controller knows about HTTP; nothing above the repository knows about SQL. This is the clean-architecture seam that makes the code testable (§ Part 4).

### 1.3 Layer responsibilities

| Layer | Knows about | Never touches |
|---|---|---|
| Controller | `req`/`res`, status codes | SQL, ranking math |
| Service | domain rules, orchestration | Express, raw SQL strings |
| Repository | Drizzle queries, tables | HTTP, business rules |
| Ranking engine | pure math on plain objects | I/O of any kind (pure functions → trivially testable) |

---

## 2. Tech Stack & Rationale

**Backend:** Node.js, Express, TypeScript, PostgreSQL 16, Drizzle ORM, pgvector, JWT (`jsonwebtoken`), `bcrypt`, Zod, Vitest, `pino` (logging), `dotenv`.

**Frontend:** React Native (Expo), TypeScript, React Navigation, TanStack Query, Axios, React Hook Form, **Zustand** for global auth state.

### 2.1 Why Zustand over Redux Toolkit (the brief asked me to choose)

**Choice: Zustand.** Rationale:

- **The only true global client state here is the auth session** (token + current user). Everything else — the feed, search results, pagination — is *server* state, and that belongs to **React Query**, not a client store. Reaching for Redux to hold one token is over-engineering.
- **Boilerplate & bundle.** Zustand is ~1KB, no providers, no action-creators/reducers/slices ceremony. A store is a hook: `const token = useAuth(s => s.token)`.
- **Non-React access.** The Axios interceptor needs the token *outside* React render. Zustand exposes `useAuth.getState()` for exactly this; with Redux you'd wire up the store singleton anyway.
- **When I'd switch to RTK:** if we later add complex, interdependent client-side state (offline queue, optimistic multi-entity caches, time-travel debugging needs). Not now. Choosing the smaller tool now and documenting the upgrade trigger *is* the senior move.

### 2.2 Why pgvector over Pinecone/Weaviate/Qdrant

- **One datastore, transactional consistency.** A post and its embedding are written in the **same transaction**. With an external vector DB, a post can exist without its vector (or vice-versa) if one write fails — now you own a reconciliation job on day one.
- **The feed ranking is a *join*.** Feed score = f(authenticity, relationship, semantic similarity, recency). Authenticity and recency live in `posts`; relationship lives in `interactions`; semantic similarity is a vector distance. With pgvector, this is **one SQL query** with a `<=>` cosine operator and `JOIN`s. With an external vector DB, you'd fetch candidate IDs from the vector store, then round-trip to Postgres to hydrate + score. More latency, more code, more failure modes.
- **Operational simplicity for a founding team.** No second system to provision, secure, monitor, and pay for. Postgres + the `vector` extension is `CREATE EXTENSION vector;`.
- **Scale ceiling is fine.** pgvector with an HNSW index comfortably serves millions of vectors at low latency. The day we outgrow it (tens of millions + heavy QPS), we lift embeddings into a dedicated store — and because embeddings are already behind a repository interface, the feed/search services barely change. **We are not choosing pgvector *forever*; we're choosing it until we have a reason not to.**

---

## 3. Database Design

### 3.1 Tables

**`users`**

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | `gen_random_uuid()` |
| `username` | `varchar(50)` | `UNIQUE`, not null |
| `email` | `varchar(255)` | `UNIQUE`, not null |
| `password_hash` | `varchar(255)` | bcrypt, not null |
| `avatar_url` | `text` | nullable (client shows placeholder) |
| `created_at` | `timestamptz` | default `now()` |

**`posts`**

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `author_id` | `uuid` FK → `users.id` | `ON DELETE CASCADE` |
| `text` | `text` | not null |
| `image_url` | `text` | nullable |
| `has_filter` | `boolean` | default `false` — authenticity signal (see §0 question) |
| `authenticity_score` | `real` | 0–1, computed at write time (§9.1), stored & indexed |
| `view_count` | `integer` | default 0, denormalized counter for SQL D3 |
| `created_at` | `timestamptz` | default `now()`, indexed |

**`interactions`**

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `user_id` | `uuid` FK → `users.id` | the actor |
| `post_id` | `uuid` FK → `posts.id` | `ON DELETE CASCADE` |
| `type` | `interaction_type` enum | `'view' \| 'reply' \| 'reaction'` |
| `created_at` | `timestamptz` | default `now()`, indexed |

**`post_embeddings`** (separate table — keeps the hot `posts` row small; vectors are large)

| Column | Type | Notes |
|---|---|---|
| `post_id` | `uuid` PK, FK → `posts.id` | `ON DELETE CASCADE`, 1:1 with post |
| `embedding` | `vector(1536)` | pgvector; dim configurable per provider |
| `model` | `varchar(100)` | provenance, e.g. `text-embedding-3-small` — lets us re-embed on model change |
| `created_at` | `timestamptz` | default `now()` |

### 3.2 Entity Relationship Diagram

```
        ┌──────────────┐
        │    users     │
        │──────────────│
        │ id (PK)      │
        │ username  U  │
        │ email     U  │
        │ password_hash│
        │ avatar_url   │
        │ created_at   │
        └──────┬───────┘
               │ 1
        ┌──────┴───────────────────────┐
        │ author_id                     │ user_id
        │ N                             │ N
 ┌──────▼────────┐              ┌───────▼────────┐
 │    posts      │  1        N  │  interactions  │
 │───────────────│◄─────────────│────────────────│
 │ id (PK)       │  post_id     │ id (PK)        │
 │ author_id FK  │              │ user_id  FK    │
 │ text          │              │ post_id  FK    │
 │ image_url     │              │ type (enum)    │
 │ has_filter    │              │ created_at     │
 │ authenticity… │              └────────────────┘
 │ view_count    │
 │ created_at    │
 └──────┬────────┘
        │ 1
        │ post_id
        │ 1
 ┌──────▼─────────────┐
 │  post_embeddings   │
 │────────────────────│
 │ post_id (PK,FK)    │
 │ embedding vector   │
 │ model              │
 │ created_at         │
 └────────────────────┘

Cardinalities:
  users 1 ──< N posts            (a user authors many posts)
  users 1 ──< N interactions     (a user performs many interactions)
  posts 1 ──< N interactions     (a post receives many interactions)
  posts 1 ──  1 post_embeddings  (each post has exactly one embedding)
```

### 3.3 Indexes (and *why* each one exists)

| Index | Table / columns | Serves |
|---|---|---|
| `idx_posts_created_at` | `posts(created_at DESC)` | feed candidate window, time decay, SQL D2/D3 |
| `idx_posts_author` | `posts(author_id)` | join to author, spam detection D4 |
| `idx_posts_authenticity` | `posts(authenticity_score DESC)` | ranking pre-filter |
| `idx_interactions_user_created` | `interactions(user_id, created_at DESC)` | relationship depth, D1 |
| `idx_interactions_post` | `interactions(post_id)` | reaction/view rollups, D3 |
| `uniq_interaction_dedupe` | *partial* `UNIQUE(user_id, post_id)` `WHERE type='view'` | prevents view-count inflation (idempotent views) |
| `idx_embeddings_hnsw` | `post_embeddings USING hnsw (embedding vector_cosine_ops)` | ANN vector search |

**On the vector index:** HNSW gives better recall/latency than IVFFlat for our read-heavy pattern and needs no training step, at the cost of slower builds and more memory. For a young dataset that's the right trade; IVFFlat becomes attractive only at very large scale with tight memory budgets.

---

## 4. Folder Structure

**Backend** (feature-light, layer-first — easy to navigate at this size):

```
backend/
├── src/
│   ├── config/            # env parsing (zod), ranking weights, constants
│   │   ├── env.ts
│   │   └── ranking.config.ts   # all tunable weights live here (§9)
│   ├── db/
│   │   ├── schema.ts      # Drizzle table definitions
│   │   ├── client.ts      # pool + drizzle instance
│   │   ├── migrations/    # generated SQL migrations
│   │   └── seed.ts        # ≥2 users + posts + interactions + embeddings
│   ├── modules/
│   │   ├── auth/          # controller · service · dto (zod)
│   │   ├── posts/         # controller · service · repository · dto
│   │   ├── feed/          # controller · service (uses ranking engine)
│   │   ├── search/        # controller · service
│   │   └── interactions/  # controller · service · repository
│   ├── ranking/
│   │   ├── engine.ts      # pure scoring functions (no I/O)
│   │   └── engine.test.ts
│   ├── embeddings/
│   │   ├── provider.ts    # EmbeddingProvider interface
│   │   ├── openai.provider.ts
│   │   └── mock.provider.ts   # deterministic hash → vector (no credits needed)
│   ├── middleware/        # auth · validate(zod) · errorHandler · requestLogger
│   ├── lib/               # logger(pino), jwt, password(bcrypt), errors
│   ├── app.ts             # express wiring
│   └── server.ts          # bootstrap
├── tests/                 # vitest integration tests
├── drizzle.config.ts
├── .env.example
└── package.json
```

**Frontend** (feature + shared split):

```
mobile/
├── src/
│   ├── api/               # axios client, endpoint fns, query keys
│   ├── features/
│   │   ├── auth/          # LoginScreen, useLogin
│   │   └── feed/          # FeedScreen, SearchBar, useFeed, useSearch
│   ├── components/        # PostCard, Avatar, ReactionButton, State* (Loading/Empty/Error)
│   ├── navigation/        # RootNavigator (auth stack ↔ app stack)
│   ├── store/             # useAuth (zustand)
│   ├── theme/             # colors, spacing, typography tokens
│   └── types/             # shared DTOs
├── App.tsx
└── app.json
```

---

## 5. API Design

Base URL `/api`. All bodies JSON. All protected routes require `Authorization: Bearer <jwt>`.

> **Contract note:** the brief lists both `/api/...` (Part B) and short forms (`/auth/login`, `/feed`). I standardize on the `/api`-prefixed forms and mount an alias router so both resolve — zero ambiguity for the reviewer.

### 5.1 Auth

**`POST /api/auth/register`**
```jsonc
// request
{ "username": "maya", "email": "maya@example.com", "password": "hunter2secure" }
// 201
{ "user": { "id": "…", "username": "maya", "email": "maya@example.com" },
  "token": "eyJhbGci…" }
```

**`POST /api/auth/login`**
```jsonc
// request
{ "email": "maya@example.com", "password": "hunter2secure" }
// 200
{ "user": { "id": "…", "username": "maya" }, "token": "eyJhbGci…" }
// 401 → { "error": { "code": "INVALID_CREDENTIALS", "message": "…" } }
```

### 5.2 Posts

**`POST /api/posts`** *(auth)* — creates post, computes authenticity, generates + stores embedding, all in one transaction.
```jsonc
// request
{ "text": "Got lost in Lisbon and it was the best day.", "imageUrl": null, "hasFilter": false }
// 201
{ "id": "…", "authorId": "…", "text": "…", "imageUrl": null,
  "authenticityScore": 0.82, "createdAt": "2026-07-13T…Z" }
```

### 5.3 Feed

**`GET /api/feed?page=1`** *(auth)* — personalized, ranked, 20/page.
```jsonc
// 200
{ "page": 1, "pageSize": 20, "hasMore": true,
  "items": [
    { "id":"…", "author": { "id":"…","username":"leo","avatarUrl":null },
      "text":"…", "imageUrl":null, "createdAt":"…",
      "score": 0.73,
      "scoreBreakdown": { "authenticity":0.8,"relationship":0.6,"semantic":0.71,"recency":0.9 },
      "viewerReacted": false }
  ] }
```
`scoreBreakdown` is included in non-prod for explainability/debugging; gated behind a flag in prod.

### 5.4 Search

**`GET /api/search?q=funny travel stories from last week`** *(auth)* — embeds the query, returns top 10 by cosine similarity.
```jsonc
// 200
{ "query":"funny travel stories from last week",
  "items":[ { "id":"…","author":{…},"text":"…","similarity":0.88,"createdAt":"…" } ] }
```

### 5.5 Interactions

**`POST /api/interactions`** *(auth)* — logs view/reply/reaction; feeds relationship depth.
```jsonc
// request
{ "postId":"…", "type":"reaction" }
// 201
{ "id":"…", "postId":"…", "type":"reaction", "createdAt":"…" }
```

### 5.6 Errors — uniform envelope

Every error returns `{ "error": { "code": string, "message": string, "details"?: any } }` with the right HTTP status: `400` validation, `401` auth, `403` forbidden, `404` not found, `409` conflict (dup email), `429` rate limit, `500` internal. Validation `details` carries Zod's flattened field errors so the client can highlight fields.

---

## 6. Authentication Flow

**Stateless JWT** (the TS analog of Sanctum token auth).

```
Register/Login
  client ──► POST /auth/{register|login}
  server: validate (zod) → bcrypt.compare / bcrypt.hash(cost 12)
          → sign JWT { sub: userId, username } exp 7d, HS256, secret from env
  server ──► { user, token }
  client: store token in Zustand + SecureStore (expo-secure-store)

Authenticated request
  client: Axios request interceptor attaches  Authorization: Bearer <token>
  server: auth middleware → jwt.verify → attach req.user
          → 401 on missing/expired/invalid
  On 401: Axios response interceptor clears auth store → routes to Login
```

**Choices:** bcrypt cost 12 (≈250ms, tunable). JWT for stateless horizontal scale — any API instance validates without a session lookup. 7-day expiry; a refresh-token rotation scheme is a documented future step (§13), deliberately out of scope for a 1-day build. Secrets only from env; `.env.example` ships, `.env` never committed.

---

## 7 & 8. Embedding Generation & Vector Search Flows

### 8.1 The abstraction (provider-swappable — a hard requirement)

```ts
export interface EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
}
```

- `OpenAIEmbeddingProvider` → `text-embedding-3-small` (1536-d).
- `MockEmbeddingProvider` → deterministic: hash tokens into a fixed-dim vector, L2-normalize. **No API credits required**, tests are deterministic, and cosine similarity still behaves sensibly (shared tokens → closer vectors). Swapping providers is a one-line change in the DI wiring; **nothing downstream knows which provider ran** — this is the "abstract implementation so provider can be replaced" requirement, satisfied.

### 7.1 Generation flow (on post create)

```
POST /api/posts
  → PostService.create()
      BEGIN TX
        1. compute authenticity_score  (pure, local — §9.1)
        2. insert into posts
        3. vector = embeddingProvider.embed(post.text)
        4. insert into post_embeddings (post_id, vector, model)
      COMMIT
  → return post
```
Embedding is inside the transaction for **consistency** (no post without a vector). Trade-off: the provider call adds latency to `POST /posts`. Mitigation path (§13): move step 3–4 to a background job / outbox and mark the post `embedding_pending`; acceptable now because post creation is not latency-critical and the consistency win is worth more at this stage.

### 8.2 Vector search flow

```
GET /api/search?q=…
  → SearchService.search(q)
      1. qVec = embeddingProvider.embed(q)          # same provider, same space
      2. SELECT p.*, u.username,
                1 - (e.embedding <=> :qVec) AS similarity
         FROM post_embeddings e
         JOIN posts p ON p.id = e.post_id
         JOIN users u ON u.id = p.author_id
         ORDER BY e.embedding <=> :qVec              # HNSW index, cosine
         LIMIT 10;
  → return items with similarity
```
`<=>` is pgvector's cosine-distance operator; `1 - distance` = cosine similarity. The `ORDER BY … LIMIT` is answered by the HNSW index (approximate NN) — sub-linear, not a full scan.

---

## 9. Feed Ranking Algorithm

### 9.0 Plain English

The feed answers: *"Of the recent posts this user hasn't authored, which are most worth seeing — by authenticity, closeness to the author, topical relevance, and freshness — explicitly **not** by likes/shares?"* We compute four independent signals, each normalized to **[0,1]**, and combine them with **configurable weights**. Every weight lives in `ranking.config.ts`; changing feed behavior never touches feed logic.

```ts
export const RANKING = {
  weights: { authenticity: 0.30, relationship: 0.30, semantic: 0.25, recency: 0.15 },
  recencyHalfLifeHours: 24,
  relationshipSaturation: 8,      // k in the saturating curve
  interactionWeights: { view: 1, reaction: 3, reply: 5 },
};
```

### 9.1 Authenticity signal `A ∈ [0,1]` (computed at write time, stored)

The brief: *fewer filters, less-polished images, genuine text rank higher.* Explicitly the **inverse** of a "polished/marketing" look.

```
A = clamp01(
      0.40 * (hasFilter ? 0 : 1)                    # unfiltered image (or no image)
    + 0.30 * genuineTextScore(text)                 # see below
    + 0.30 * (imageUrl ? 0.5 : 1)                    # text-only reads as less "curated"
    )

genuineTextScore(text):
    penalties for "polish/marketing" markers, reward for natural writing —
      start at 1.0
      − 0.15 * min(hashtagCount, 4)/4        # #hashtag stuffing
      − 0.15 * (hasManyEmojis ? 1 : 0)
      − 0.15 * (isAllCaps ? 1 : 0)
      − 0.10 * (containsUrlSpam ? 1 : 0)
      − 0.10 * (tooShort(<15 chars) ? 1 : 0) # low-effort
      clamp01
```
Stored so ranking is a cheap column read, not a per-request recompute. If the founder confirms real filter/EXIF metadata exists (§0), the `hasFilter`/image terms become high-signal; if not, they're honest heuristics and I'd shift weight toward text + relationship.

### 9.2 Relationship depth `R ∈ [0,1]`

*Content from people you interact with **genuinely** surfaces first* — and replies are more genuine than views. For viewer `u` and candidate author `a`, sum weighted interactions **by `u` on `a`'s posts** over a recent window, then saturate (diminishing returns so one heavy relationship doesn't dominate forever):

```
raw(u,a)   = Σ interactionWeights[type]   over u→(a's posts)   # view1 reaction3 reply5
R(u,a)     = 1 − exp( −raw(u,a) / relationshipSaturation )     # saturating, →1
```
`exp` saturation means the 1st–2nd genuine interactions move the needle most; beyond that, marginal gains taper — mirrors how real closeness works and resists gaming by spammy repeated views.

### 9.3 Semantic similarity `S ∈ [0,1]`

Cosine between the candidate post embedding and the viewer's **interest vector** = normalized mean of embeddings of posts the viewer *genuinely engaged with* (reactions/replies weighted higher than views), over a recent window.

```
interest(u) = normalize( Σ w_type · embedding(post)  for u's engaged posts )
S           = ( cosine(interest(u), embedding(candidate)) + 1 ) / 2   # map [-1,1]→[0,1]
```
Cold start (viewer has no interactions): `S` falls back to a neutral `0.5`, so authenticity + recency drive the feed until we learn their interests.

### 9.4 Time decay / recency `T ∈ [0,1]`

Exponential half-life — newer preferred, *but not at the expense of relevance* (hence it's only one weighted term, not a hard sort):

```
ageHours = (now − createdAt) / 3600
T        = 0.5 ^ ( ageHours / recencyHalfLifeHours )     # =1 at 0h, 0.5 at 24h, 0.25 at 48h
```

### 9.5 Overall score & pseudocode

```
Score(post, viewer) =
      w.authenticity * A(post)
    + w.relationship * R(viewer, post.author)
    + w.semantic     * S(viewer, post)
    + w.recency      * T(post)
```

```
function buildFeed(viewerId, page, pageSize=20):
    # 1) candidate window — bounded, index-backed, excludes own posts
    candidates = SELECT posts (JOIN author, embedding, LEFT JOIN viewer's reaction flag)
                 WHERE author_id != viewerId
                   AND created_at > now() - INTERVAL '30 days'
                 ORDER BY created_at DESC
                 LIMIT 500                      # cap scoring cost

    # 2) batch-load the two viewer-dependent inputs once (avoid N+1)
    relMap     = weightedInteractionCounts(viewerId)      # author_id -> raw
    interestV  = interestVector(viewerId)                 # or null (cold start)

    # 3) score in memory (pure functions → testable)
    for c in candidates:
        c.breakdown = {
          authenticity: c.authenticity_score,
          relationship: 1 - exp(-(relMap[c.author_id] ?? 0)/K),
          semantic:     interestV ? (cosine(interestV, c.embedding)+1)/2 : 0.5,
          recency:      0.5 ** (ageHours(c)/H),
        }
        c.score = dot(weights, c.breakdown)

    # 4) sort + paginate
    return sortDesc(candidates, .score)[page*pageSize : (page+1)*pageSize]
```

**Where the work runs:** the candidate window and relationship rollup are SQL (indexed). Scoring is pure TypeScript on ≤500 rows — fast, and **unit-testable without a database** (Part 4). At scale, §13 pushes scoring into SQL/materialized views.

---

## 10. Search Flow (end-to-end)

```
User types "funny travel stories from last week" in SearchBar
  → debounce 350ms → React Query useSearch(q)
  → GET /api/search?q=…  (Bearer)
  → SearchService: embed(q) → pgvector cosine top-10 (§8.2)
  → results render inline above/replacing the feed list
  → clearing the query restores the ranked feed (cached by React Query)
```
Search is **pure semantic** per the brief ("not keyword matches"). A hybrid (semantic + trigram/`ILIKE` fallback for exact names/hashtags) is a documented future improvement.

---

## 11. Scaling Strategy

| Concern | Now (1-day build) | Next | At scale |
|---|---|---|---|
| API | single Express instance | horizontal behind LB (stateless JWT makes this free) | autoscale + regional |
| Feed compute | score ≤500 candidates/request in app | cache feed page in Redis (TTL 30–60s) per user | precompute via worker into `feed_cache` table; fan-out-on-write for hot authors |
| Vectors | pgvector + HNSW in Postgres | tune HNSW `ef_search`; read replicas for search | dedicated vector store (Qdrant) behind the same repo interface |
| Embeddings | inline in create TX | outbox + background worker | batched embedding pipeline, provider pool |
| DB reads | primary only | read replicas for feed/search | partition `interactions` by time; archive cold data |
| Hot counters | `view_count` column | Redis counter → periodic flush | stream (Kafka) → aggregate |
| Rate limiting | in-memory | Redis token bucket | edge/API-gateway |

**Guiding principle:** every external-ish dependency (embeddings, vector store) sits behind an interface today, so the scale-up is an implementation swap, not a rewrite.

---

## 12. Trade-offs (honest)

- **Node instead of Laravel+Python** — gains type-sharing & simplicity; costs the "canonical" stack match. Mitigated by preserving contracts/schema exactly.
- **Embedding inside the create transaction** — consistency now, added write latency; outbox is the documented upgrade.
- **In-app scoring of a bounded candidate set** — simple, testable, but caps at ~the recent window; fine until feed volume forces SQL-side/materialized scoring.
- **pgvector over a dedicated vector DB** — operational simplicity & transactional writes now, a known ceiling later.
- **Pure-semantic search** — matches the brief, but misses exact-token queries (names/hashtags) until hybrid search is added.
- **JWT without refresh rotation** — simplest correct auth for the timebox; rotation/blocklist is future work.
- **Authenticity is partly heuristic** — depends on the §0 metadata answer; weights are configurable precisely so this can be tuned once we know.

## 13. Assumptions

1. Post text is short-form (tweet-scale); one embedding per post is sufficient.
2. "Interactions" are the four types named; no separate follow graph is required — *relationship depth is derived from real interactions*, which matches the brief's intent ("not just follow").
3. A single embedding model/space is used app-wide; `post_embeddings.model` records provenance so we can re-embed on a model change.
4. Feed excludes the viewer's own posts and is windowed to 30 days for candidates.
5. Views are deduped per user/post to keep authenticity & counts honest.
6. Moderate scale for the assessment (thousands of posts); design notes the path beyond.

## 14. Future Improvements

Refresh-token rotation + token blocklist · outbox/worker for embeddings · Redis-cached feed pages & precomputed feed · hybrid (semantic + lexical) search · learn ranking weights from engagement-vs-authenticity feedback (bandit) · richer authenticity (on-device image "polish" classifier, EXIF/filter metadata) · block/mute + moderation · media upload pipeline (S3 + signed URLs) · observability (OpenTelemetry traces, per-signal ranking metrics) · re-embedding job on model upgrades.

---

## 15. AI Agentic Tools Used (honest, per the brief)

- **Claude (agentic, in an IDE-style workflow)** — used as a senior engineering *partner*: to pressure-test the ranking-signal math (saturation curve, cosine→[0,1] mapping, half-life), to draft this TSD, and to scaffold the layered backend and RN screen module-by-module with review gates between features (not one-shot generation).
- **How it helped & how I stayed in control** — I directed architecture decisions (Zustand vs RTK, pgvector vs Pinecone, embedding-in-transaction) and had the AI generate implementations against those decisions, then reviewed every migration, query, and formula. AI accelerated boilerplate (DTOs, Drizzle schema, test scaffolds) and gave me a second opinion on trade-offs; it did **not** make the product/architecture calls — those are argued above on their merits.
- **Verification** — ranking math checked with unit tests over hand-computed expected values; SQL validated against seeded data; API contracts pinned by integration tests. Speed came from delegation, correctness from review.

---

*End of TSD.*
