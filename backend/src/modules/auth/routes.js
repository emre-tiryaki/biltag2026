import rateLimit from '@fastify/rate-limit';
import { authenticate, checkApiWrite, endSession, startSession } from '../../shared/auth.js';
import { badRequest } from '../../shared/errors.js';
import { credentials, registration } from './schemas.js';
import * as service from './service.js';

export default async function authRoutes(app) {
  app.addHook('onRequest', async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    checkApiWrite(req);
  });
  await app.register(rateLimit, { global: false });
  const authLimit = { rateLimit: { max: 5, timeWindow: '1 minute' } };

  app.post('/register', {
    schema: registration,
    config: authLimit,
    async preValidation(req) {
      // Check the submitted type before schema validation can coerce values such as null to 0.
      if (typeof req.body?.dailyMinutes !== 'number') {
        throw badRequest('Family daily minutes must be a number');
      }
    },
  }, async (req, reply) => {
    const identity = await startSession(req, reply, (session) =>
      service.registerFamily(app.db, req.body, app.today(), session));
    return reply.code(201).send(identity);
  });

  app.post('/login', { schema: credentials, config: authLimit }, async (req, reply) =>
    startSession(req, reply, (session) => service.login(app.db, req.body, session)));

  app.post('/logout', endSession);

  app.get('/me', { onRequest: authenticate }, async (req) => ({
    email: req.user.email, familyId: req.user.familyId,
  }));
}
