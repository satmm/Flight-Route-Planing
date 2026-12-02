import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../../config/logger';
import { HttpError } from '../../lib/httpError';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(HttpError.notFound(`Route not found: ${req.method} ${req.path}`));
}

/** Single place that maps errors to the `{ error, details?, requestId }` response shape. */
export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof ZodError) {
    res.status(400).json({ error: 'Invalid request', details: error.flatten().fieldErrors, requestId: req.id });
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.statusCode).json({ error: error.message, details: error.details, requestId: req.id });
    return;
  }

  // body-parser errors (malformed JSON, payload too large) carry a status.
  const status = (error as { status?: number })?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: (error as Error).message, requestId: req.id });
    return;
  }

  logger.error({ err: error, requestId: req.id }, 'Unhandled API error');
  res.status(500).json({ error: 'Unexpected server error', requestId: req.id });
}
