import compression from 'compression';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { corsOrigins, env } from './config/env';
import { logger } from './config/logger';
import { Container } from './container';
import { errorHandler, notFoundHandler } from './http/middlewares/errorHandler';
import { requestContext } from './http/middlewares/requestContext';
import { createApiRouter } from './http/routes';

export function createApp(container: Container) {
  const app = express();

  app.disable('x-powered-by');
  // Behind nginx / a load balancer: trust the first proxy for client IPs (rate limiting).
  app.set('trust proxy', 1);

  app.use(requestContext);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.id,
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  app.use(helmet());
  app.use(compression());
  app.use(
    cors({
      // Unknown origins get no CORS headers (browser blocks) rather than a 500.
      origin: (origin, callback) => callback(null, !origin || corsOrigins.includes(origin)),
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(
    '/api',
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      limit: env.RATE_LIMIT_MAX,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      skip: (req) => req.path === '/health',
    }),
  );

  app.get('/', (_req, res) => res.json({ service: 'flight-navigation-api', docs: '/api/health' }));
  app.use('/api', createApiRouter(container.flightController, container.systemController));
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
