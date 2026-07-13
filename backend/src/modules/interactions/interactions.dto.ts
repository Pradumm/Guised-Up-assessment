import { z } from 'zod';

export const createInteractionSchema = z.object({
  postId: z.string().uuid(),
  type: z.enum(['view', 'reply', 'reaction']),
});

export type CreateInteractionInput = z.infer<typeof createInteractionSchema>;
