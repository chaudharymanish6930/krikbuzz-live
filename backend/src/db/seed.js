import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Pool } = pg;

async function run() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing in .env');
  }

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@krikbuzz.local').trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'change_me_admin_123';
  const fanEmail = (process.env.SEED_FAN_EMAIL || 'fan@krikbuzz.local').trim().toLowerCase();
  const fanPassword = process.env.SEED_FAN_PASSWORD || 'change_me_fan_123';

  const pool = new Pool({ connectionString: databaseUrl });
  const client = await pool.connect();

  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = await fs.readFile(schemaPath, 'utf8');

    const adminHash = await bcrypt.hash(adminPassword, 10);
    const fanHash = await bcrypt.hash(fanPassword, 10);

    await client.query('BEGIN');
    await client.query(schemaSql);

    await client.query(
      `INSERT INTO matches (
         id, title, status, innings, batting_team, bowling_team, runs, wickets, legal_balls, last_seq
       )
       VALUES ($1, $2, 'live', 1, $3, $4, 0, 0, 0, 0)
       ON CONFLICT (id) DO NOTHING`,
      ['demo', 'Krikbuzz Live Demo Match', 'India XI', 'Australia XI']
    );

    await client.query(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, $3, 'admin'), ($4, $5, $6, 'fan')
       ON CONFLICT (email) DO NOTHING`,
      [adminEmail, adminHash, 'Match Admin', fanEmail, fanHash, 'Demo Fan']
    );

    await client.query('COMMIT');
    console.log('DB schema applied and demo seed verified.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});