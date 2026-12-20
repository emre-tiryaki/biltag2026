import { authenticate } from '../../shared/auth.js';
import { id } from '../../shared/schemas.js';
import { sendInitialInvitation } from '../auth/account-links.js';
import { materialNames, parentProfileFields, partnerInput } from '../auth/schemas.js';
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
  app.put('/profile/materials', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['materials'], properties: { materials: materialNames } } },
  }, async (req) => service.saveMaterials(app.db, req.user.id, req.body.materials));
  app.post('/profile/partner', { schema: { body: partnerInput } }, async (req, reply) => {
    const { id: partnerId, ...partner } = await service.addPartner(app.db, req.user.id, req.body, app.today());
    await sendInitialInvitation(app, partnerId);
    return reply.code(201).send(partner);
  });
  app.patch('/profile/children/:id', {
    schema: {
      params: { type: 'object', required: ['id'], properties: { id } },
      body: patchBody(childProfileFields),
    },
  }, async (req) => service.saveChild(app.db, req.user.id, req.params.id, req.body, app.today()));
}
