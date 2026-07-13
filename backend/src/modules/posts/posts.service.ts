import { postsRepository } from './posts.repository.js';
import { computeAuthenticity } from '../../ranking/authenticity.js';
import { embeddingProvider } from '../../embeddings/index.js';
import type { CreatePostInput } from './posts.dto.js';
import type { Post } from '../../db/schema.js';

export interface PostView {
  id: string;
  authorId: string;
  text: string;
  imageUrl: string | null;
  authenticityScore: number;
  createdAt: string;
}

const toView = (p: Post): PostView => ({
  id: p.id,
  authorId: p.authorId,
  text: p.text,
  imageUrl: p.imageUrl,
  authenticityScore: p.authenticityScore,
  createdAt: p.createdAt.toISOString(),
});

export const postsService = {
  async create(authorId: string, input: CreatePostInput): Promise<PostView> {
    // 1) authenticity (pure, local)
    const authenticityScore = computeAuthenticity({
      text: input.text,
      imageUrl: input.imageUrl,
      hasFilter: input.hasFilter,
    });

    // 2) embedding (provider-abstracted)
    const embedding = await embeddingProvider.embed(input.text);

    // 3) atomic write of post + embedding
    const post = await postsRepository.createWithEmbedding({
      post: {
        authorId,
        text: input.text,
        imageUrl: input.imageUrl,
        hasFilter: input.hasFilter,
        authenticityScore,
      },
      embedding,
      model: embeddingProvider.model,
    });

    return toView(post);
  },
};
