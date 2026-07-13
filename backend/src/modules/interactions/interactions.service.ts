import { interactionsRepository } from './interactions.repository.js';
import { NotFoundError } from '../../lib/errors.js';
import type { CreateInteractionInput } from './interactions.dto.js';

export interface InteractionView {
  id: string;
  postId: string;
  type: 'view' | 'reply' | 'reaction';
  createdAt: string;
}

export const interactionsService = {
  async record(userId: string, input: CreateInteractionInput): Promise<InteractionView> {
    const post = await interactionsRepository.postExists(input.postId);
    if (!post) throw new NotFoundError('Post not found');

    const row = await interactionsRepository.create(userId, input.postId, input.type);
    return {
      id: row.id,
      postId: row.postId,
      type: row.type,
      createdAt: row.createdAt.toISOString(),
    };
  },
};
