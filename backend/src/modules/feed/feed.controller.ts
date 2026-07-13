import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { feedService } from './feed.service.js';

const feedQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

export const feedRouter = Router();

feedRouter.get(
  '/',
  requireAuth,
  validate({ query: feedQuery }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const result = await feedService.getFeed(req.user!.id, page, 20);
    res.status(200).json(result);
  }),
);
