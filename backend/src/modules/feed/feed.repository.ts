import { and, desc, eq, gt, ne, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { interactions, postEmbeddings, posts, users } from '../../db/schema.js';
import { RANKING } from '../../config/ranking.config.js';

export interface FeedCandidate {
  id: string;
  authorId: string;
  username: string;
  avatarUrl: string | null;
  text: string;
  imageUrl: string | null;
  authenticityScore: number;
  createdAt: Date;
  embedding: number[] | null;
  viewerReacted: boolean;
}

export interface EngagedEmbedding {
  embedding: number[];
  type: 'view' | 'reply' | 'reaction';
}

export const feedRepository = {
  /** Recent posts NOT authored by the viewer, newest first, bounded (TSD §9.5). */
  async getCandidates(viewerId: string): Promise<FeedCandidate[]> {
    const windowStart = new Date(Date.now() - RANKING.candidateWindowDays * 86_400_000);
    const rows = await db
      .select({
        id: posts.id,
        authorId: posts.authorId,
        username: users.username,
        avatarUrl: users.avatarUrl,
        text: posts.text,
        imageUrl: posts.imageUrl,
        authenticityScore: posts.authenticityScore,
        createdAt: posts.createdAt,
        embedding: postEmbeddings.embedding,
        viewerReacted: sql<boolean>`EXISTS (
          SELECT 1 FROM ${interactions} i
          WHERE i.post_id = ${posts.id} AND i.user_id = ${viewerId} AND i.type = 'reaction'
        )`,
      })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.authorId))
      .leftJoin(postEmbeddings, eq(postEmbeddings.postId, posts.id))
      .where(and(ne(posts.authorId, viewerId), gt(posts.createdAt, windowStart)))
      .orderBy(desc(posts.createdAt))
      .limit(RANKING.candidateLimit);
    return rows as FeedCandidate[];
  },

  /**
   * Weighted interaction totals by the viewer toward each author.
   * Returns raw weighted sums keyed by authorId (relationship depth input, §9.2).
   *
   * We aggregate plain COUNTs per (author, type) in SQL and apply the
   * configurable interaction weights in JS. This keeps the weights in one place
   * (ranking.config) and avoids Postgres typing a parameterized CASE result as
   * text (which broke SUM(...)).
   */
  async getRelationshipWeights(viewerId: string): Promise<Map<string, number>> {
    const w = RANKING.interactionWeights;
    const rows = await db
      .select({
        authorId: posts.authorId,
        type: interactions.type,
        count: sql<number>`count(*)::int`,
      })
      .from(interactions)
      .innerJoin(posts, eq(posts.id, interactions.postId))
      .where(eq(interactions.userId, viewerId))
      .groupBy(posts.authorId, interactions.type);

    const map = new Map<string, number>();
    for (const r of rows) {
      const weighted = (w[r.type] ?? 0) * Number(r.count);
      map.set(r.authorId, (map.get(r.authorId) ?? 0) + weighted);
    }
    return map;
  },

  /** Embeddings of posts the viewer engaged with — builds the interest vector (§9.3). */
  async getEngagedEmbeddings(viewerId: string, limit = 100): Promise<EngagedEmbedding[]> {
    const rows = await db
      .select({ embedding: postEmbeddings.embedding, type: interactions.type })
      .from(interactions)
      .innerJoin(postEmbeddings, eq(postEmbeddings.postId, interactions.postId))
      .where(eq(interactions.userId, viewerId))
      .orderBy(desc(interactions.createdAt))
      .limit(limit);
    return rows as EngagedEmbedding[];
  },
};
