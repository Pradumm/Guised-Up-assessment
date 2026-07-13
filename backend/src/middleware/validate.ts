import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { ValidationError } from '../lib/errors.js';

type Schemas = {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
};

/**
 * Validation middleware factory. Parses body/query/params with Zod and REPLACES
 * them with the typed, coerced result. Any failure becomes a 400 with flattened
 * field errors in `details` (TSD §5.6).
 */
export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.body) req.body = schemas.body.parse(req.body);
      if (schemas.query) Object.assign(req.query, schemas.query.parse(req.query));
      if (schemas.params) Object.assign(req.params, schemas.params.parse(req.params));
      next();
    } catch (err) {
      if (err instanceof ZodError) throw new ValidationError(err.flatten().fieldErrors);
      throw err;
    }
  };
}

/** Helper: infer the parsed type of a schema for use in controllers. */
export type Infer<T extends ZodTypeAny> = z.infer<T>;
