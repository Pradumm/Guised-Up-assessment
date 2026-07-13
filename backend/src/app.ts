import express, { type Express } from 'express';
import pinoHttp from 'pino-http';
import { logger } from './lib/logger.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.controller.js';
import { postsRouter } from './modules/posts/posts.controller.js';
import { feedRouter } from './modules/feed/feed.controller.js';
import { searchRouter } from './modules/search/search.controller.js';
import { interactionsRouter } from './modules/interactions/interactions.controller.js';

/** Builds the Express app (no listen) — imported directly by integration tests. */
export function createApp(): Express {
  const app = express();

  app.use(express.json({ limit: '1mb' }));
  app.use(pinoHttp({ logger }));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  // Mounted under /api (primary) — the brief lists /api/* endpoints.
  const api = express.Router();
  api.use('/auth', authRouter);
  api.use('/posts', postsRouter);
  api.use('/feed', feedRouter);
  api.use('/search', searchRouter);
  api.use('/interactions', interactionsRouter);
  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
