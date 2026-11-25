// Creates a panel user, or resets the password of an existing one.
// Usage: npm run user:create -- <username> "<Display name>"   (asks for the password)

import { createInterface } from 'node:readline/promises';
import { sql } from '../lib/db.js';
import { hashPassword } from '../lib/auth.js';

const [username, name] = process.argv.slice(2);
if (!username || !name) {
  console.error('Uso: npm run user:create -- <usuario> "<Nombre>"');
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question('Contraseña (mínimo 8 caracteres): ');
rl.close();
if (password.length < 8) {
  console.error('La contraseña es muy corta');
  process.exit(1);
}

// Usernames are matched in lowercase at login (api/session.js), so they're stored that way too
await sql`
  insert into users (username, name, password_hash)
  values (${username.toLowerCase()}, ${name}, ${await hashPassword(password)})
  on conflict (username) do update set name = excluded.name, password_hash = excluded.password_hash`;
console.log(`Listo: ${username.toLowerCase()} puede entrar al panel`);
await sql.end();
