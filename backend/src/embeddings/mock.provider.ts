import { createHash } from 'node:crypto';
import type { EmbeddingProvider } from './provider.js';

/**
 * Deterministic, credit-free embedding provider (TSD §8.1).
 *
 * How it stays useful (not random): each token is hashed to a handful of
 * dimensions and accumulated, then the vector is L2-normalized. Texts sharing
 * tokens therefore point in similar directions, so cosine similarity is
 * meaningful — good enough to exercise feed semantics and search end-to-end
 * without an API key, and fully deterministic for tests.
 *
 * Swap to OpenAI by setting EMBEDDING_PROVIDER=openai — nothing downstream changes.
 */
export class MockEmbeddingProvider implements EmbeddingProvider {
  readonly model = 'mock-hash-v1';
  constructor(readonly dimensions: number) {}

  async embed(text: string): Promise<number[]> {
    return this.embedSync(text);
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.embedSync(t));
  }

  private embedSync(text: string): number[] {
    const vec = new Array<number>(this.dimensions).fill(0);
    const tokens = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

    for (const token of tokens) {
      // Hash → 8 bytes → spread the token's weight across a few dimensions.
      const h = createHash('sha256').update(token).digest();
      for (let i = 0; i < 4; i++) {
        const idx = h.readUInt16BE(i * 2) % this.dimensions;
        const sign = h[i * 2 + 1]! % 2 === 0 ? 1 : -1;
        vec[idx]! += sign;
      }
    }

    // L2-normalize so cosine similarity is well-behaved.
    const norm = Math.sqrt(vec.reduce((s, x) => s + x * x, 0)) || 1;
    return vec.map((x) => x / norm);
  }
}
