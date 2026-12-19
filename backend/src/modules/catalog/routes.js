import * as catalog from './repository.js';

// Public option lists the registration screen loads.
export default async function catalogRoutes(app) {
  app.get('/interests', async () => catalog.listInterests(app.db));
  app.get('/materials', async () => catalog.listMaterials(app.db));
}
