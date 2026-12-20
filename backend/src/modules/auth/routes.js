import rateLimit from '@fastify/rate-limit';
import { authenticate, checkApiWrite, endSession, readSession, SESSION_COOKIE, startSession } from '../../shared/auth.js';
import { AppError, badRequest, notFound } from '../../shared/errors.js';
import { changePassword, sendAccountLink, sendInitialInvitation, sendRecoveryLink, updateInvitationEmail, useAccountLink } from './account-links.js';
import { consentFields, requireConsent } from './consent.js';
import { acceptPartnerConsent, findPendingPartner } from './repository.js';
import { credentials, emailRequest, linkPassword, passwordChange, registration } from './schemas.js';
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
      const dailyMinutes = req.body?.dailyMinutes;
      if (dailyMinutes !== undefined && typeof dailyMinutes !== 'number') {
        throw badRequest('Family daily minutes must be a number');
      }
      await checkConsent(req);
    },
  }, async (req, reply) => {
    const identity = await startSession(req, reply, async (session) => {
      const { email, partnerId } = await service.registerFamily(app.db, req.body, app.today(), session);
      if (partnerId) await sendInitialInvitation(app, partnerId);
      return { email };
    });
    return reply.code(201).send(identity);
  });

  app.post('/login', { schema: credentials, config: authLimit }, async (req, reply) =>
    startSession(req, reply, (session) => service.login(app.db, req.body, session)));

  app.post('/account/invitation/resend', { onRequest: authenticate, config: authLimit }, async (req, reply) => {
    const partnerId = await findPendingPartner(app.db, req.user.id);
    if (!partnerId) throw notFound('No pending partner invitation');
    await sendAccountLink(app, partnerId, 'invite');
    return reply.code(204).send();
  });

  app.patch('/account/invitation', { onRequest: authenticate, schema: emailRequest, config: authLimit }, async (req) => ({
    email: await updateInvitationEmail(app, req.user.id, req.body.email),
  }));

  app.post('/account/invitation/accept', { schema: linkPassword, config: authLimit }, async (req, reply) => {
    await useAccountLink(app.db, 'invite', req.body);
    return reply.code(204).send();
  });

  app.post('/account/password/forgot', { schema: emailRequest, config: authLimit }, async (req, reply) => {
    if (!app.sendAccountMail) throw new AppError(503, 'Account email unavailable');
    reply.code(202).send({ message: 'If the account exists, an email will be sent' });
    // Respond before looking up the email or contacting SMTP.
    void sendRecoveryLink(app, req.body.email).catch((err) => {
      if (!(err instanceof AppError) || err.statusCode >= 500) app.log.warn('Account recovery email could not be sent');
    });
    return reply;
  });

  app.post('/account/password/reset', { schema: linkPassword, config: authLimit }, async (req, reply) => {
    await useAccountLink(app.db, 'reset', req.body);
    return reply.code(204).send();
  });

  app.post('/account/password/change', { onRequest: readSession, schema: passwordChange, config: authLimit }, async (req, reply) => {
    await changePassword(app.db, req.user, req.body);
    return reply.clearCookie(SESSION_COOKIE, app.sessionCookieOptions).code(204).send();
  });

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
