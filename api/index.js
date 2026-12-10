import { createApp } from '../server/app.js';
import dataStore from '../server/services/dataStore.js';

const app = createApp({ serveStatic: false });

export default async function handler(req, res) {
  await dataStore.ensureInitialized();

  // Normalize URL in case runtime forwards /api/index.js directly
  if (typeof req.url === 'string' && req.url.startsWith('/api/index.js')) {
    req.url = req.url.replace(/^\/api\/index\.js/, '/api') || '/api';
  }

  return app(req, res);
}
