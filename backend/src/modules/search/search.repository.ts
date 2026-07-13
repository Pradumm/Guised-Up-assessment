import { sql } from 'drizzle-orm';
import { db } from '../../db/client.js';

export interface SearchRow {
  id: string;
  authorId: string;
  username: string;
  avatarUrl: string | null;
  text: string;
  imageUrl: string | null;
  createdAt: Date;
  similarity: number;
}

export const searchRepository = {
  /**
   * Top-N posts by cosine similarity to the query vector, via the HNSW index
   * (TSD §8.2). `<=>` is pgvector cosine distance; 1 - distance = similarity.
   */
  async searchByVector(queryVector: number[], limit = 10): Promise<SearchRow[]> {
    const vectorLiteral = `[${queryVector.join(',')}]`;
    const rows = await db.execute(sql`
      SELECT p.id,
             p.author_id                       AS "authorId",
             u.username,
             u.avatar_url                       AS "avatarUrl",
             p.text,
             p.image_url                        AS "imageUrl",
             p.created_at                       AS "createdAt",
             1 - (e.embedding <=> ${vectorLiteral}::vector) AS similarity
      FROM post_embeddings e
      JOIN posts p ON p.id = e.post_id
      JOIN users u ON u.id = p.author_id
      ORDER BY e.embedding <=> ${vectorLiteral}::vector
      LIMIT ${limit};
    `);
    return (rows.rows ?? rows) as unknown as SearchRow[];
  },
};
