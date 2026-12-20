import rateLimit from '@fastify/rate-limit';
import { checkApiWrite, endSession, readSession, startSession } from '../../shared/auth.js';
import { AppError, badRequest } from '../../shared/errors.js';
import { consentFields, requireConsent } from './consent.js';
import { acceptPartnerConsent } from './repository.js';
import { credentials, registration } from './schemas.js';
import * as service from './service.js';

export default async function authRoutes(app) {
  app.addHook('onRequest', async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    checkApiWrite(req);
  });
  await app.register(rateLimit, { global: false });
  const authLimit = { rateLimit: { max: 5, timeWindow: '1 minute' } };
  const checkConsent = async (req) => requireConsent(req.body, app.consentDocuments.version);

  app.get('/consent', async () => app.consentDocuments);

  app.post('/register', {
    schema: registration,
    config: authLimit,
    async preValidation(req) {
      // Check the submitted type before schema validation can coerce values such as null to 0.
      if (typeof req.body?.dailyMinutes !== 'number') {
        throw badRequest('Family daily minutes must be a number');
      }
      await checkConsent(req);
    },
  }, async (req, reply) => {
    const identity = await startSession(req, reply, (session) =>
      service.registerFamily(app.db, req.body, app.today(), session));
    return reply.code(201).send(identity);
  });

  app.post('/login', { schema: credentials, config: authLimit }, async (req, reply) =>
    startSession(req, reply, (session) => service.login(app.db, req.body, session)));

  app.post('/logout', endSession);

  app.get('/me', { onRequest: readSession }, async ({ user }) => user.consentRequired
    ? { email: user.email, consentRequired: true }
    : { email: user.email, familyId: user.familyId });

  app.post('/consent', {
    onRequest: readSession,
    preValidation: checkConsent,
    schema: { body: {
      type: 'object', additionalProperties: false, required: Object.keys(consentFields), properties: consentFields,
    } },
  }, async (req, reply) => {
    if (req.user.id === req.user.familyId) throw new AppError(403, 'Only the partner can give partner consent');
    await acceptPartnerConsent(app.db, req.user.id, req.body.consentVersion);
    return reply.code(204).send();
  });
}
