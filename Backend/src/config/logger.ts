import pino from 'pino';
import { env } from './env';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  base: { service: 'flight-navigation-api' },
  redact: ['req.headers.authorization', 'req.headers.cookie'],
});
