import { authenticate } from '../../shared/auth.js';
import { assessmentUpdate } from './schemas.js';
import * as service from './service.js';

// Every route here is for a signed-in parent and returns family data that must not be cached.
export default async function childrenRoutes(app) {
  app.addHook('onRequest', authenticate);

  app.get('/children', async (req) => service.listProfiles(app.db, {
    familyId: req.user.familyId, date: app.today(),
  }));

  app.put('/children/:id/development-assessment', { schema: assessmentUpdate }, async (req) => service.saveAssessment(app.db, {
    childId: req.params.id,
    familyId: req.user.familyId,
    developmentGoals: req.body.developmentGoals,
    date: app.today(),
  }));
}
