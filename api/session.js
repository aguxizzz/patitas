// Login for the panel. GET says who is logged in, POST logs in with username and password,
// DELETE logs out. The session itself is a signed cookie (lib/auth.js), and login attempts
// are capped per IP (lib/login-limit.js).

import { sql } from '../lib/db.js';
import { json, error, readJson } from '../lib/http.js';
import { currentUser, sessionCookie, clearedCookie } from '../lib/auth.js';
import { checkPassword } from '../lib/password.js';
import { MAX_ATTEMPTS, clientIp, minutesLocked, recordAttempt, clearAttempts } from '../lib/login-limit.js';

/** 429 with the wait in words for the form, and in seconds for anything reading Retry-After. */
function tooMany(minutes) {
  const wait = minutes === 1 ? '1 minuto' : `${minutes} minutos`;
  return json({ error: `Demasiados intentos. Probá de nuevo en ${wait}` }, 429, { 'Retry-After': String(minutes * 60) });
}

export default {
  async fetch(request) {
    if (request.method === 'GET') {
      const user = await currentUser(request);
      return user ? json({ user }) : error('No hay sesión', 401);
    }

    if (request.method === 'POST') {
      const body = await readJson(request);
      const username = String(body?.username ?? '').trim().toLowerCase();
      const password = String(body?.password ?? '');
      if (!username || !password) return error('Completá usuario y contraseña');

      const ip = clientIp(request);
      const locked = await minutesLocked(ip);
      if (locked) return tooMany(locked);
      // Recorded first and counted again: several requests fired at once all pass the check above,
      // but only the first few fit under the cap once each one is in the table
      await recordAttempt(ip);
      const raced = await minutesLocked(ip, MAX_ATTEMPTS);
      if (raced) return tooMany(raced);

      const [user] = await sql`select id, username, name, password_hash from users where username = ${username}`;
      // Same message for a wrong user and a wrong password, so the form doesn't reveal which usernames exist
      if (!user || !(await checkPassword(password, user.password_hash))) {
        return error('Usuario o contraseña incorrectos', 401);
      }
      await clearAttempts(ip);
      return json(
        { user: { id: user.id, username: user.username, name: user.name } },
        200,
        { 'Set-Cookie': sessionCookie(user.id) },
      );
    }

    if (request.method === 'DELETE') {
      return json({ ok: true }, 200, { 'Set-Cookie': clearedCookie() });
    }

    return error('Método no permitido', 405);
  },
};
