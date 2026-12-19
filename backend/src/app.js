import Fastify from 'fastify';
import jwt from '@fastify/jwt';
import authRoutes from './modules/auth/routes.js';
import catalogRoutes from './modules/catalog/routes.js';
import childrenRoutes from './modules/children/routes.js';
import developmentRoutes from './modules/development/routes.js';
import { istanbulDate } from './shared/dates.js';
import { errorHandler } from './shared/errors.js';

// Feature modules, each a Fastify plugin mounted under /api. Add new features here.
const MODULES = [catalogRoutes, developmentRoutes, authRoutes, childrenRoutes];

// db: a pg Pool (or a stand-in with query/connect); now: injectable clock for tests.
export function buildApp({ db, jwtSecret, logger = false, now = () => new Date() }) {
  const app = Fastify({ logger });
  app.decorate('db', db);
  // the product's calendar day, which decides children's ages and age-group programs
  app.decorate('today', () => istanbulDate(now()));
  app.setErrorHandler(errorHandler);
  app.register(jwt, { secret: jwtSecret });
  for (const module of MODULES) app.register(module, { prefix: '/api' });
  return app;
}
