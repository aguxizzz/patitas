// controla el acceso al panel. GET consulta la sesión, POST comprueba usuario y contraseña y DELETE cierra la sesión.
// lib/auth.js firma la cookie de sesión y lib/login-limit.js cuenta los intentos por dirección ip.

import { sql } from '../lib/db.js';
import { json, error, readJson } from '../lib/http.js';
import { currentUser, sessionCookie, clearedCookie } from '../lib/auth.js';
import { checkPassword } from '../lib/password.js';
import { MAX_ATTEMPTS, clientIp, minutesLocked, recordAttempt, clearAttempts } from '../lib/login-limit.js';

/** el código 429 indica que toca esperar. Retry-After expresa la misma espera en segundos. */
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
      // se vuelve a contar después de registrar el intento para aplicar el límite también a solicitudes simultáneas.
      await recordAttempt(ip);
      const raced = await minutesLocked(ip, MAX_ATTEMPTS);
      if (raced) return tooMany(raced);

      const [user] = await sql`select id, username, name, password_hash from users where username = ${username}`;
      // el mismo mensaje para ambos errores evita revelar cuáles nombres de usuario existen.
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
