import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';

import { env } from './config/env';
import { logger } from './config/logger';
import routes from './routes';
import { errorHandler } from './middleware/error.middleware';
import { notFoundHandler } from './middleware/notFound.middleware';

// side-effect import — augments Express.Request with `user` everywhere
import './types/express';

/**
 * Build a fully-wired Express app. Exported (not started) so integration tests
 * can mount it via supertest without binding a real port.
 */
export function buildApp(): Express {
  const app = express();

  // trust the first proxy (Railway sits in front of us); needed for
  // express-rate-limit to see the real client IP and for secure cookies
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(
    pinoHttp({
      logger,
      // health checks would otherwise dominate the log volume
      autoLogging: { ignore: (req) => req.url === '/api/health' },
    }),
  );

  app.use('/api', routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
