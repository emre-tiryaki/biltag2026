import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import authRoutes from './modules/auth/routes.js';
import { consentDocuments } from './modules/auth/consent.js';
import catalogRoutes from './modules/catalog/routes.js';
import childrenRoutes from './modules/children/routes.js';
import developmentRoutes from './modules/development/routes.js';
import plansRoutes from './modules/plans/routes.js';
import profileRoutes from './modules/profile/routes.js';
import worksheetsRoutes from './modules/worksheets/routes.js';
import { istanbulDate } from './shared/dates.js';
import { SESSION_COOKIE, SESSION_MAX_AGE } from './shared/auth.js';
import { errorHandler } from './shared/errors.js';
import { generateText } from './shared/gemini.js';

// Feature modules, each a Fastify plugin mounted under /api. Add new features here.
const MODULES = [catalogRoutes, developmentRoutes, authRoutes, childrenRoutes, plansRoutes, profileRoutes, worksheetsRoutes];

// db: a pg Pool (or a stand-in with query/connect); now: injectable clock for tests;
// gemini: prompt => reply text, replaced in tests so they never call the real API.
export function buildApp({
  db, jwtSecret, secureCookies = false, logger = false,
  now = () => new Date(), gemini = generateText, trustProxy = false, consentController, sendAccountMail = null,
}) {
  const app = Fastify({ logger, trustProxy });
  app.decorate('db', db);
  // the product's calendar day, used to determine children's ages
  app.decorate('today', () => istanbulDate(now()));
  app.decorate('gemini', gemini);
  app.decorate('sendAccountMail', sendAccountMail);
  app.decorate('consentDocuments', consentDocuments(consentController));
  app.setErrorHandler(errorHandler);
  app.decorate('sessionCookieOptions', { path: '/api', httpOnly: true, sameSite: 'strict', secure: secureCookies });
  app.register(cookie);
  app.register(jwt, {
    secret: jwtSecret,
    cookie: { cookieName: SESSION_COOKIE },
    sign: { expiresIn: `${SESSION_MAX_AGE}s` },
  });
  for (const module of MODULES) app.register(module, { prefix: '/api' });
  return app;
}
