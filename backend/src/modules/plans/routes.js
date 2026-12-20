import { authenticate } from '../../shared/auth.js';
import { currentPlan, feedbackUpdate, findPlan, openDay } from './schemas.js';
import * as service from './service.js';

// Weekly development plan of one child. Family data: never cached.
export default async function plansRoutes(app) {
  app.addHook('onRequest', authenticate);
  const scope = (req) => ({ db: app.db, childId: req.params.id, familyId: req.user.familyId, today: app.today() });

  app.get('/children/:id/weekly-plan', { schema: findPlan }, async (req) => service.findPlan(scope(req)));

  app.post('/children/:id/weekly-plan', { schema: currentPlan }, async (req) => service.currentPlan({
    ...scope(req), checkIn: req.body?.checkIn, ask: app.gemini, log: req.log,
  }));

  app.post('/children/:id/weekly-plan/days/:date/activity', { schema: openDay }, async (req) => service.openDay({
    ...scope(req), date: req.params.date,
  }));

  app.post('/children/:id/weekly-plan/days/:date/next-activity', { schema: openDay }, async (req) => service.nextActivity({
    ...scope(req), date: req.params.date,
  }));

  app.post('/children/:id/weekly-plan/days/:date/plain-activity', { schema: openDay }, async (req) => service.plainActivity({
    ...scope(req), date: req.params.date,
  }));

  app.put('/children/:id/weekly-plan/days/:date/feedback', { schema: feedbackUpdate }, async (req) => service.saveFeedback({
    ...scope(req), date: req.params.date, feedback: req.body.feedback,
  }));
}
