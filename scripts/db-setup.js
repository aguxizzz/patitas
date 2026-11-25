// Creates the tables (db/schema.sql) and, only if there are no animals yet, loads db/seed.sql.
// Safe to run more than once. Usage: npm run db:setup

import { sql } from '../lib/db.js';

await sql.file('db/schema.sql');
const [{ count }] = await sql`select count(*)::int as count from animals`;
if (count === 0) {
  await sql.file('db/seed.sql');
  console.log('Tablas creadas y animales de ejemplo cargados');
} else {
  console.log(`Tablas al día (ya hay ${count} animales, no se cargó el seed)`);
}
await sql.end();
