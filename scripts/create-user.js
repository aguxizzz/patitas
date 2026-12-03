// Creates a panel user, or resets the password of an existing one. Hashes the password here in Node
// and writes the row through wrangler, since D1 is only reachable from Cloudflare's side.
// Usage: npm run user:create -- <username> "<Display name>"            (local database)
//        npm run user:create -- <username> "<Display name>" --remote   (the deployed one)

import { createInterface } from 'node:readline/promises';
import { execFileSync } from 'node:child_process';
import { hashPassword } from '../lib/password.js';

const args = process.argv.slice(2);
const remote = args.includes('--remote');
const [username, name] = args.filter((arg) => arg !== '--remote');
if (!username || !name) {
  console.error('Uso: npm run user:create -- <usuario> "<Nombre>" [--remote]');
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question('Contraseña (mínimo 8 caracteres): ');
rl.close();
if (password.length < 8) {
  console.error('La contraseña es muy corta');
  process.exit(1);
}

// wrangler's --command takes plain SQL with no parameters, so text values get their quotes doubled,
// which is how SQLite escapes them. The hash is only hex, digits and colons
const quote = (value) => `'${value.replaceAll("'", "''")}'`;
// Usernames are matched in lowercase at login (api/session.js), so they're stored that way too
const query = `insert into users (username, name, password_hash)
  values (${quote(username.toLowerCase())}, ${quote(name)}, ${quote(await hashPassword(password))})
  on conflict (username) do update set name = excluded.name, password_hash = excluded.password_hash`;

// execFileSync without a shell: the SQL goes as one argument and nothing in it gets interpreted
execFileSync('npx', ['wrangler', 'd1', 'execute', 'patitas', remote ? '--remote' : '--local', '--command', query], {
  stdio: ['ignore', 'ignore', 'inherit'],
});
console.log(`Listo: ${username.toLowerCase()} puede entrar al panel${remote ? ' (en el sitio publicado)' : ''}`);
