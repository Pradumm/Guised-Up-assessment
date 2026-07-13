import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { MockEmbeddingProvider } from './mock.provider.js';
import { OpenAIEmbeddingProvider } from './openai.provider.js';
import type { EmbeddingProvider } from './provider.js';

export type { EmbeddingProvider } from './provider.js';

/**
 * Composition root for embeddings: reads config and returns the concrete
 * provider. This is the ONLY place that knows which implementation is live.
 */
export function createEmbeddingProvider(): EmbeddingProvider {
  if (env.EMBEDDING_PROVIDER === 'openai') {
    if (!env.OPENAI_API_KEY) {
      throw new Error('EMBEDDING_PROVIDER=openai but OPENAI_API_KEY is not set');
    }
    logger.info({ model: env.OPENAI_EMBEDDING_MODEL }, 'using OpenAI embedding provider');
    return new OpenAIEmbeddingProvider(
      env.OPENAI_EMBEDDING_MODEL,
      env.EMBEDDING_DIMENSIONS,
      env.OPENAI_API_KEY,
    );
  }

  logger.info('using mock embedding provider (deterministic, no credits)');
  return new MockEmbeddingProvider(env.EMBEDDING_DIMENSIONS);
}

/** Process-wide singleton. */
export const embeddingProvider = createEmbeddingProvider();
