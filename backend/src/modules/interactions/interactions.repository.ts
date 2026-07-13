import { and, eq, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { interactions, posts, type Interaction } from '../../db/schema.js';

export const interactionsRepository = {
  postExists(postId: string): Promise<{ id: string } | undefined> {
    return db.query.posts.findFirst({ columns: { id: true }, where: eq(posts.id, postId) });
  },

  /**
   * Record an interaction. Views are idempotent (unique index dedupe) and bump
   * the denormalized view_count exactly once; replies/reactions always insert.
   */
  async create(
    userId: string,
    postId: string,
    type: 'view' | 'reply' | 'reaction',
  ): Promise<Interaction> {
    return db.transaction(async (tx) => {
      if (type === 'view') {
        const [row] = await tx
          .insert(interactions)
          .values({ userId, postId, type })
          .onConflictDoNothing()
          .returning();
        if (row) {
          await tx
            .update(posts)
            .set({ viewCount: sql`${posts.viewCount} + 1` })
            .where(eq(posts.id, postId));
          return row;
        }
        // Already viewed — return the existing row (idempotent).
        const existing = await tx.query.interactions.findFirst({
          where: and(
            eq(interactions.userId, userId),
            eq(interactions.postId, postId),
            eq(interactions.type, 'view'),
          ),
        });
        return existing!;
      }

      const [row] = await tx.insert(interactions).values({ userId, postId, type }).returning();
      return row!;
    });
  },
};
