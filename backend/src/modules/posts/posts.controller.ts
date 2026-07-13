import { Router } from 'express';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createPostSchema } from './posts.dto.js';
import { postsService } from './posts.service.js';

export const postsRouter = Router();

postsRouter.post(
  '/',
  requireAuth,
  validate({ body: createPostSchema }),
  asyncHandler(async (req, res) => {
    const post = await postsService.create(req.user!.id, req.body);
    res.status(201).json(post);
  }),
);
