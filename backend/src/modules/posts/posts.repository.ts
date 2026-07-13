import { db } from '../../db/client.js';
import { postEmbeddings, posts, type NewPost, type Post } from '../../db/schema.js';

interface CreatePostWithEmbedding {
  post: NewPost;
  embedding: number[];
  model: string;
}

export const postsRepository = {
  /**
   * Insert a post AND its embedding atomically (TSD §7.1). If the embedding
   * write fails, the post is rolled back — no post ever exists without a vector.
   */
  async createWithEmbedding({ post, embedding, model }: CreatePostWithEmbedding): Promise<Post> {
    return db.transaction(async (tx) => {
      const [row] = await tx.insert(posts).values(post).returning();
      await tx.insert(postEmbeddings).values({ postId: row!.id, embedding, model });
      return row!;
    });
  },
};
