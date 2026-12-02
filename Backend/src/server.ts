import { createServer } from 'node:http';
import { createApp } from './app';
import { env, features } from './config/env';
import { logger } from './config/logger';
import { createContainer } from './container';
import { attachWebSocketServer } from './realtime/websocketServer';

async function main(): Promise<void> {
  const container = createContainer();
  const airportCount = await container.airports.warmUp();

  const server = createServer(createApp(container));
  const wss = attachWebSocketServer(server, container.flightService);

  server.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, airports: airportCount, features, trackingMode: env.FLIGHT_TRACKING_MODE },
      `Flight navigation API listening on http://localhost:${env.PORT}`,
    );
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    for (const client of wss.clients) client.close(1001, 'server-shutdown');
    wss.close();
    server.close(() => process.exit(0));
    // Don't hang forever on keep-alive connections.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

process.on('unhandledRejection', (reason) => logger.error({ err: reason }, 'Unhandled promise rejection'));

main().catch((error) => {
  logger.fatal({ err: error }, 'Failed to start server');
  process.exit(1);
});
