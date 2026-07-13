/**
 * The seam that keeps the AI provider swappable (TSD §8.1).
 * Services depend on THIS interface, never on OpenAI/mock directly.
 */
export interface EmbeddingProvider {
  /** Provenance string stored on each embedding row (e.g. "text-embedding-3-small"). */
  readonly model: string;
  /** Vector dimensionality this provider emits. */
  readonly dimensions: number;
  /** Embed a single text into a dense vector. */
  embed(text: string): Promise<number[]>;
  /** Embed many texts (used by the seeder / batch jobs). */
  embedBatch(texts: string[]): Promise<number[][]>;
}
