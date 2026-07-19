import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth';
import { DomainError } from '../../domain/errors';

type AsyncRouteHandler = (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<unknown>;

export const asyncHandler = (fn: AsyncRouteHandler) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as unknown as AuthenticatedRequest, res, next)).catch(next);
  };
};

export const errorHandler = (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
  if (err instanceof DomainError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return;
  }
  console.error('[UNHANDLED ERROR]', err);
  res.status(500).json({ error: 'An unexpected error occurred', code: 'INTERNAL_ERROR' });
};
