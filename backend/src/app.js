import Fastify from 'fastify';
import jwt from '@fastify/jwt';
import authRoutes from './modules/auth/routes.js';
import catalogRoutes from './modules/catalog/routes.js';
import childrenRoutes from './modules/children/routes.js';
import developmentRoutes from './modules/development/routes.js';
import plansRoutes from './modules/plans/routes.js';
import profileRoutes from './modules/profile/routes.js';
import { istanbulDate } from './shared/dates.js';
import { errorHandler } from './shared/errors.js';
import { generateText } from './shared/gemini.js';

// Feature modules, each a Fastify plugin mounted under /api. Add new features here.
const MODULES = [catalogRoutes, developmentRoutes, authRoutes, childrenRoutes, plansRoutes, profileRoutes];

// db: a pg Pool (or a stand-in with query/connect); now: injectable clock for tests;
// gemini: prompt => reply text, replaced in tests so they never call the real API.
export function buildApp({ db, jwtSecret, logger = false, now = () => new Date(), gemini = generateText }) {
  const app = Fastify({ logger });
  app.decorate('db', db);
  // the product's calendar day, used to determine children's ages
  app.decorate('today', () => istanbulDate(now()));
  app.decorate('gemini', gemini);
  app.setErrorHandler(errorHandler);
  app.register(jwt, { secret: jwtSecret });
  for (const module of MODULES) app.register(module, { prefix: '/api' });
  return app;
}
