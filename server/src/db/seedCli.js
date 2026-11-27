import { db } from './database.js';
import { seedDatabase } from './seed.js';

const result = await seedDatabase(db, { force: true });
console.log('Seed completed:', JSON.stringify(result));
