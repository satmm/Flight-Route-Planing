import { randomUUID } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { metrics } from '../../monitoring/metrics';

/** Correlation id for logs (echoed back as `x-request-id`) and request metrics. */
export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('x-request-id');
  const requestId = incoming && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
  req.id = requestId;
  res.setHeader('x-request-id', requestId);
  res.on('finish', () => metrics.recordRequest(req.method, res.statusCode));
  next();
}
// `req.id` is typed by pino-http's IncomingMessage augmentation; pino-http reuses it via genReqId.
