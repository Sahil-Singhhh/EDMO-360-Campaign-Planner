import { env, validateEnv } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';

async function bootstrap() {
  validateEnv();
  await connectDatabase(env.mongodbUri);
  console.log('[EDMO360] Connected to MongoDB.');

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[EDMO360] API server listening on port ${env.port} (${env.nodeEnv})`);
  });
}

bootstrap().catch((err) => {
  console.error('[EDMO360] Fatal startup error:', err.message);
  process.exit(1);
});
