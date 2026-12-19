import { recommendDevelopmentGoals } from './domain.js';
import { assessmentPreview } from './schemas.js';

// Stateless assessment preview, including before any child is saved.
export default async function developmentRoutes(app) {
  app.post('/development-assessment/preview', { schema: assessmentPreview }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    return { recommendations: recommendDevelopmentGoals(req.body.answers) };
  });
}
