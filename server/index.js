import 'dotenv/config';
import { createApp } from './app.js';
import dataStore from './services/dataStore.js';

const PORT = Number(process.env.PORT) || 8080;

async function start() {
  await dataStore.init();
  const app = createApp();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RescueNet AI server listening on http://localhost:${PORT}`);
    console.log(`Storage mode: ${dataStore.getStorageMode()}`);
  });
}

start().catch((err) => {
  console.error('Failed to start RescueNet AI server:', err);
  process.exit(1);
});
