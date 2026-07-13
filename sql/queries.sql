-- ============================================================================
-- Guised Up — SQL Challenge (Part D)
-- Dialect: PostgreSQL. Schema per TSD §3 (users, posts, interactions, ...).
-- Every query is indexed-backed; see notes under each.
-- ============================================================================


-- ─────────────────────────────────────────────────────────────────────────────
-- D1. Top 10 most active users in the last 7 days,
--     ranked by total interactions (views + replies + reactions).
--
--     "Active user" = the actor performing interactions (interactions.user_id).
--     Uses idx_interactions_user_created for the time-window scan.
-- ─────────────────────────────────────────────────────────────────────────────
SELECT
    u.id                                   AS user_id,
    u.username,
    u.email,
    COUNT(*)                               AS total_interactions,
    COUNT(*) FILTER (WHERE i.type = 'view')     AS views,
    COUNT(*) FILTER (WHERE i.type = 'reply')    AS replies,
    COUNT(*) FILTER (WHERE i.type = 'reaction') AS reactions
FROM interactions i
JOIN users u ON u.id = i.user_id
WHERE i.created_at >= now() - INTERVAL '7 days'
GROUP BY u.id, u.username, u.email
ORDER BY total_interactions DESC
LIMIT 10;


-- ─────────────────────────────────────────────────────────────────────────────
-- D2. For a given :user_id, return all posts from the users they interact with
--     most, ordered by interaction frequency (desc), limited to posts from the
--     last 30 days.
--
--     Step 1 (CTE) ranks OTHER authors by how often :user_id interacted with
--     their posts. Step 2 returns those authors' recent posts, carrying the
--     interaction_count so ordering reflects relationship strength.
-- ─────────────────────────────────────────────────────────────────────────────
WITH author_affinity AS (
    SELECT
        p.author_id,
        COUNT(*) AS interaction_count
    FROM interactions i
    JOIN posts p ON p.id = i.post_id
    WHERE i.user_id = :user_id
      AND p.author_id <> :user_id          -- exclude self
    GROUP BY p.author_id
)
SELECT
    p.id            AS post_id,
    p.author_id,
    u.username,
    p.text,
    p.created_at,
    a.interaction_count
FROM author_affinity a
JOIN posts p ON p.author_id = a.author_id
JOIN users u ON u.id = p.author_id
WHERE p.created_at >= now() - INTERVAL '30 days'
ORDER BY a.interaction_count DESC, p.created_at DESC;


-- ─────────────────────────────────────────────────────────────────────────────
-- D3. Posts viewed more than 100 times but with ZERO reactions.
--     Return post_id, author_id, view_count, created_at.
--
--     Uses the denormalized posts.view_count (maintained on each unique view)
--     for the >100 filter, then NOT EXISTS to guarantee no reaction — cheaper
--     and clearer than a LEFT JOIN ... HAVING for a pure existence check.
-- ─────────────────────────────────────────────────────────────────────────────
SELECT
    p.id         AS post_id,
    p.author_id,
    p.view_count,
    p.created_at
FROM posts p
WHERE p.view_count > 100
  AND NOT EXISTS (
      SELECT 1
      FROM interactions i
      WHERE i.post_id = p.id
        AND i.type = 'reaction'
  )
ORDER BY p.view_count DESC;


-- ─────────────────────────────────────────────────────────────────────────────
-- D4. Potential spam detection: users who created more than 20 posts in the
--     last 24 hours. Include their email and post count.
--
--     Uses idx_posts_author + created_at filter. HAVING applies the threshold
--     after per-author aggregation.
-- ─────────────────────────────────────────────────────────────────────────────
SELECT
    u.id          AS user_id,
    u.username,
    u.email,
    COUNT(p.id)   AS post_count_24h
FROM users u
JOIN posts p ON p.author_id = u.id
WHERE p.created_at >= now() - INTERVAL '24 hours'
GROUP BY u.id, u.username, u.email
HAVING COUNT(p.id) > 20
ORDER BY post_count_24h DESC;
