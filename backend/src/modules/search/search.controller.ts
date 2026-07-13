import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { searchService } from './search.service.js';

const searchQuery = z.object({
  q: z.string().min(1, 'q is required').max(300),
});

export const searchRouter = Router();

searchRouter.get(
  '/',
  requireAuth,
  validate({ query: searchQuery }),
  asyncHandler(async (req, res) => {
    const result = await searchService.search(String(req.query.q));
    res.status(200).json(result);
  }),
);
