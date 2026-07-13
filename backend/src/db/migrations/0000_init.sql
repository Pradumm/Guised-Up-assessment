-- ============================================================================
-- Guised Up — initial schema (TSD §3)
-- Hand-authored so the pgvector extension and HNSW index are created reliably
-- (things drizzle-kit generators do not emit for `vector` columns).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()

-- ── enum ────────────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE interaction_type AS ENUM ('view', 'reply', 'reaction');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── users ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      varchar(50)  NOT NULL UNIQUE,
  email         varchar(255) NOT NULL UNIQUE,
  password_hash varchar(255) NOT NULL,
  avatar_url    text,
  created_at    timestamptz  NOT NULL DEFAULT now()
);

-- ── posts ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS posts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text               text NOT NULL,
  image_url          text,
  has_filter         boolean NOT NULL DEFAULT false,
  authenticity_score real    NOT NULL DEFAULT 0,
  view_count         integer NOT NULL DEFAULT 0,
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_posts_created_at   ON posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_author       ON posts (author_id);
CREATE INDEX IF NOT EXISTS idx_posts_authenticity ON posts (authenticity_score DESC);

-- ── interactions ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS interactions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id    uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  type       interaction_type NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_interactions_user_created ON interactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_interactions_post         ON interactions (post_id);

-- Idempotent views: a user's repeated "view" of the same post counts once,
-- keeping authenticity signals and view_count honest (TSD §3.3, assumption 5).
CREATE UNIQUE INDEX IF NOT EXISTS uniq_interaction_view_dedupe
  ON interactions (user_id, post_id)
  WHERE type = 'view';

-- ── post_embeddings (1:1 with posts) ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS post_embeddings (
  post_id    uuid PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
  embedding  vector(1536) NOT NULL,
  model      varchar(100) NOT NULL,
  created_at timestamptz  NOT NULL DEFAULT now()
);

-- Approximate-nearest-neighbor (cosine) index for feed semantic + search.
CREATE INDEX IF NOT EXISTS idx_embeddings_hnsw
  ON post_embeddings USING hnsw (embedding vector_cosine_ops);
