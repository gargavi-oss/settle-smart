import { env } from './config/env.js';
import { db } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { createApp } from './app.js';

await seedDatabase(db);

const app = createApp(db);

app.listen(env.port, () => {
  console.log(`Settle Smart API server listening on http://localhost:${env.port}`);
});
