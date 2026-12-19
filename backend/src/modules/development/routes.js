import { activityProgram, evaluateDevelopment } from './domain.js';
import { assessmentPreview, programPreview } from './schemas.js';

// Stateless previews used during registration, before any child is saved.
export default async function developmentRoutes(app) {
  app.post('/development-assessment/preview', { schema: assessmentPreview }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    return { recommendations: evaluateDevelopment(req.body.answers).recommendations };
  });

  app.post('/development-program/preview', { schema: programPreview }, async (req) => ({
    program: activityProgram(req.body.age, req.body.developmentGoals),
  }));
}
