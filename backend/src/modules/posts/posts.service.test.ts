import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../embeddings/index.js', () => ({
  embeddingProvider: {
    model: 'mock-hash-v1',
    dimensions: 4,
    embed: vi.fn(async () => [0.1, 0.2, 0.3, 0.4]),
    embedBatch: vi.fn(),
  },
}));

vi.mock('./posts.repository.js', () => ({
  postsRepository: { createWithEmbedding: vi.fn() },
}));

const { postsService } = await import('./posts.service.js');
const { postsRepository } = await import('./posts.repository.js');
const { embeddingProvider } = await import('../../embeddings/index.js');

const repo = vi.mocked(postsRepository);
const provider = vi.mocked(embeddingProvider);

beforeEach(() => vi.clearAllMocks());

describe('postsService.create', () => {
  it('computes authenticity, generates an embedding, and persists both atomically', async () => {
    repo.createWithEmbedding.mockResolvedValue({
      id: 'p1',
      authorId: 'u1',
      text: 'Got lost in Lisbon and it was wonderful.',
      imageUrl: null,
      hasFilter: false,
      authenticityScore: 0.9,
      viewCount: 0,
      createdAt: new Date(),
    });

    const res = await postsService.create('u1', {
      text: 'Got lost in Lisbon and it was wonderful.',
      imageUrl: null,
      hasFilter: false,
    });

    // embedding was generated from the post text
    expect(provider.embed).toHaveBeenCalledWith('Got lost in Lisbon and it was wonderful.');

    // repository received a computed authenticity score + the embedding + model
    const arg = repo.createWithEmbedding.mock.calls[0]![0];
    expect(arg.embedding).toEqual([0.1, 0.2, 0.3, 0.4]);
    expect(arg.model).toBe('mock-hash-v1');
    expect(arg.post.authenticityScore).toBeGreaterThan(0.8);

    expect(res.id).toBe('p1');
  });
});
