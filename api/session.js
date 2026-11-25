// Login for the panel. GET says who is logged in, POST logs in with username and password,
// DELETE logs out. The session itself is a signed cookie (lib/auth.js).

import { sql } from '../lib/db.js';
import { json, error, readJson } from '../lib/http.js';
import { currentUser, checkPassword, sessionCookie, clearedCookie } from '../lib/auth.js';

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
      if (!username || !password) return error('Completa usuario y contraseña');

      const [user] = await sql`select id, username, name, password_hash from users where username = ${username}`;
      // Same message for a wrong user and a wrong password, so the form doesn't reveal which usernames exist
      if (!user || !(await checkPassword(password, user.password_hash))) {
        return error('Usuario o contraseña incorrectos', 401);
      }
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
