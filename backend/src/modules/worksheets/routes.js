import rateLimit from '@fastify/rate-limit';
import { authenticate } from '../../shared/auth.js';
import { createWorksheet } from './schemas.js';
import * as service from './service.js';

// Each request calls Gemini, so a family may only make a few per minute.
const WORKSHEETS_PER_MINUTE = 10;

export default async function worksheetsRoutes(app) {
  await app.register(rateLimit, { global: false });
  app.addHook('onRequest', authenticate);
  const limit = { max: WORKSHEETS_PER_MINUTE, timeWindow: '1 minute', keyGenerator: (req) => `family:${req.user.familyId}` };

  app.post('/children/:id/worksheets', { schema: createWorksheet, config: { rateLimit: limit } }, async (req) => service.createWorksheet({
    db: app.db,
    childId: req.params.id,
    familyId: req.user.familyId,
    today: app.today(),
    activityId: req.body.activityId,
    difficulty: req.body.difficulty,
    ask: app.gemini,
    log: req.log,
  }));
}
