// crea un usuario del panel o cambia su contraseña. calcula la huella en node y la guarda en d1 con wrangler.
// uso local: npm run user:create -- administrador "administrador"
// añadí --remote solo para cambiar el usuario del sitio publicado.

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

// wrangler recibe la consulta como texto. duplicar las comillas simples permite guardar nombres que las contienen.
const quote = (value) => `'${value.replaceAll("'", "''")}'`;
// el inicio de sesión busca nombres de usuario en minúsculas. se guardan del mismo modo.
const query = `insert into users (username, name, password_hash)
  values (${quote(username.toLowerCase())}, ${quote(name)}, ${quote(await hashPassword(password))})
  on conflict (username) do update set name = excluded.name, password_hash = excluded.password_hash`;

// execFileSync pasa la consulta como un argumento entero a wrangler, sin pasar por una shell.
execFileSync('npx', ['wrangler', 'd1', 'execute', 'patitas', remote ? '--remote' : '--local', '--command', query], {
  stdio: ['ignore', 'ignore', 'inherit'],
});
console.log(`Listo: ${username.toLowerCase()} puede entrar al panel${remote ? ' (en el sitio publicado)' : ''}`);
