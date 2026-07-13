import type { NextFunction, Request, Response, RequestHandler } from 'express';

/**
 * Express 4 does not forward errors thrown in async handlers. This wrapper
 * catches rejected promises and passes them to next() → errorHandler.
 */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);
