import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(SERVER_ROOT, '.env') });

export const env = {
  port: Number(process.env.PORT || 5001),
  jwtSecret: process.env.JWT_SECRET || 'settle-smart-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  routingApiKey: process.env.ROUTING_API_KEY || '',
  routingProvider: process.env.ROUTING_PROVIDER || 'osrm_fallback',
  uploadDir: path.resolve(SERVER_ROOT, process.env.UPLOAD_DIR || 'uploads'),
  dbPath: path.resolve(SERVER_ROOT, process.env.DB_PATH || 'data/db.json'),
  serverRoot: SERVER_ROOT,
};
