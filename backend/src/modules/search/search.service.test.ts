import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../embeddings/index.js', () => ({
  embeddingProvider: {
    model: 'mock-hash-v1',
    dimensions: 4,
    embed: vi.fn(async () => [1, 0, 0, 0]),
    embedBatch: vi.fn(),
  },
}));

vi.mock('./search.repository.js', () => ({
  searchRepository: { searchByVector: vi.fn() },
}));

const { searchService } = await import('./search.service.js');
const { searchRepository } = await import('./search.repository.js');
const { embeddingProvider } = await import('../../embeddings/index.js');

const repo = vi.mocked(searchRepository);
const provider = vi.mocked(embeddingProvider);

beforeEach(() => vi.clearAllMocks());

describe('searchService.search', () => {
  it('embeds the query and returns shaped, ranked results', async () => {
    repo.searchByVector.mockResolvedValue([
      {
        id: 'p1', authorId: 'u1', username: 'leo', avatarUrl: null,
        text: 'funny travel story from last week', imageUrl: null,
        createdAt: new Date('2026-07-10T00:00:00Z'), similarity: 0.91,
      },
    ]);

    const res = await searchService.search('funny travel stories from last week');

    expect(provider.embed).toHaveBeenCalledWith('funny travel stories from last week');
    expect(repo.searchByVector).toHaveBeenCalledWith([1, 0, 0, 0], 10);
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({
      id: 'p1',
      author: { id: 'u1', username: 'leo' },
      similarity: 0.91,
    });
  });

  it('short-circuits on empty query without hitting the DB', async () => {
    const res = await searchService.search('   ');
    expect(res.items).toEqual([]);
    expect(repo.searchByVector).not.toHaveBeenCalled();
  });
});
