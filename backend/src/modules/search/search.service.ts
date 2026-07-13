import { searchRepository } from './search.repository.js';
import { embeddingProvider } from '../../embeddings/index.js';

export interface SearchItem {
  id: string;
  author: { id: string; username: string; avatarUrl: string | null };
  text: string;
  imageUrl: string | null;
  createdAt: string;
  similarity: number;
}

export interface SearchResult {
  query: string;
  items: SearchItem[];
}

export const searchService = {
  /** Natural-language search: embed the query, return top-10 by cosine (§10). */
  async search(query: string, limit = 10): Promise<SearchResult> {
    const trimmed = query.trim();
    if (!trimmed) return { query: trimmed, items: [] };

    const queryVector = await embeddingProvider.embed(trimmed);
    const rows = await searchRepository.searchByVector(queryVector, limit);

    return {
      query: trimmed,
      items: rows.map((r) => ({
        id: r.id,
        author: { id: r.authorId, username: r.username, avatarUrl: r.avatarUrl },
        text: r.text,
        imageUrl: r.imageUrl,
        createdAt: new Date(r.createdAt).toISOString(),
        similarity: Number(r.similarity),
      })),
    };
  },
};
