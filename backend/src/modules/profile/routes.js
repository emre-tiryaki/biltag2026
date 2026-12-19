import { authenticate } from '../../shared/auth.js';
import { id } from '../../shared/schemas.js';
import { parentProfileFields, partnerInput } from '../auth/schemas.js';
import { childProfileFields } from '../children/schemas.js';
import * as service from './service.js';

const patchBody = (properties) => ({
  type: 'object', additionalProperties: false, minProperties: 1, properties,
});

export default async function profileRoutes(app) {
  app.addHook('onRequest', authenticate);

  app.get('/profile', async (req) => service.getProfile(app.db, req.user.id));
  app.patch('/profile', { schema: { body: patchBody(parentProfileFields) } }, async (req) =>
    service.saveParent(app.db, req.user.id, req.body, app.today()));
  app.post('/profile/partner', { schema: { body: partnerInput } }, async (req, reply) =>
    reply.code(201).send(await service.addPartner(app.db, req.user.id, req.body, app.today())));
  app.patch('/profile/children/:id', {
    schema: {
      params: { type: 'object', required: ['id'], properties: { id } },
      body: patchBody(childProfileFields),
    },
  }, async (req) => service.saveChild(app.db, req.user.id, req.params.id, req.body, app.today()));
}
