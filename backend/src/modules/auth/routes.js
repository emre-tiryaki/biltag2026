import { authenticate } from '../../shared/auth.js';
import { badRequest } from '../../shared/errors.js';
import { credentials, registration } from './schemas.js';
import * as service from './service.js';

export default async function authRoutes(app) {
  const issueToken = ({ id, email, familyId }) => app.jwt.sign({ id, email, familyId });

  app.post('/register', {
    schema: registration,
    async preValidation(req) {
      // Check the submitted type before schema validation can coerce values such as null to 0.
      if (typeof req.body?.dailyMinutes !== 'number') {
        throw badRequest('Family daily minutes must be a number');
      }
    },
  }, async (req, reply) => {
    const user = await service.registerFamily(app.db, req.body, app.today());
    return reply.code(201).send({ token: issueToken(user) });
  });

  app.post('/login', { schema: credentials }, async (req) => ({
    token: issueToken(await service.verifyCredentials(app.db, req.body)),
  }));

  // reads the JWT only, no database access
  app.get('/me', { onRequest: authenticate }, async (req) => ({
    email: req.user.email, familyId: req.user.familyId,
  }));
}
