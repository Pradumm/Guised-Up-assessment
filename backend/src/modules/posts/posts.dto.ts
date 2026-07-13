import { z } from 'zod';

export const createPostSchema = z.object({
  text: z.string().min(1, 'text is required').max(2000),
  imageUrl: z.string().url().nullish().transform((v) => v ?? null),
  hasFilter: z.boolean().optional().default(false),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;
