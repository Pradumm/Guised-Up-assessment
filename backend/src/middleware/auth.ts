import type { NextFunction, Request, Response } from 'express';
import { verifyToken } from '../lib/jwt.js';
import { UnauthorizedError } from '../lib/errors.js';

/** Shape attached to authenticated requests. */
export interface AuthedUser {
  id: string;
  username: string;
}

// Augment Express's Request so `req.user` is typed everywhere.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthedUser;
    }
  }
}

/**
 * Verifies the Bearer JWT and attaches req.user.
 * Throws 401 on missing/malformed/expired tokens (handled by errorHandler).
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('authorization');
  if (!header?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing bearer token', 'MISSING_TOKEN');
  }
  const payload = verifyToken(header.slice('Bearer '.length).trim());
  req.user = { id: payload.sub, username: payload.username };
  next();
}
