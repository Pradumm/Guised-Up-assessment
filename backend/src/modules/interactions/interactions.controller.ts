import { Router } from 'express';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createInteractionSchema } from './interactions.dto.js';
import { interactionsService } from './interactions.service.js';

export const interactionsRouter = Router();

interactionsRouter.post(
  '/',
  requireAuth,
  validate({ body: createInteractionSchema }),
  asyncHandler(async (req, res) => {
    const result = await interactionsService.record(req.user!.id, req.body);
    res.status(201).json(result);
  }),
);
