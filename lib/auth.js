// crea y verifica la cookie de sesión del panel. la cookie guarda el identificador del usuario y cuándo vence.
// SESSION_SECRET permite firmar esos datos y detectar cambios cuando el navegador devuelve la cookie.

import { createHmac, timingSafeEqual } from 'node:crypto';
import { sql } from './db.js';

const COOKIE = 'patitas_session';
// el panel conserva la sesión durante 30 días.
const SESSION_DAYS = 30;

function secret() {
  const value = process.env.SESSION_SECRET;
  // el secreto largo hace más difícil adivinar la firma.
  if (!value || value.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  return value;
}

function sign(payload) {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

/** crea el valor de Set-Cookie que el navegador guardará después de iniciar sesión. */
export function sessionCookie(userId) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + SESSION_DAYS * 864e5 })).toString('base64url');
  // HttpOnly impide que javascript lea la cookie. SameSite=Lax restringe su envío desde otros sitios.
  // Secure limita su envío a https, con la excepción de localhost que permite probar en el navegador.
  return `${COOKIE}=${payload}.${sign(payload)}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${SESSION_DAYS * 86400}`;
}

export function clearedCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`;
}

/** devuelve los datos del usuario o null si la sesión falta, fue modificada o venció. */
export async function currentUser(request) {
  const cookie = request.headers.get('cookie') ?? '';
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!match) return null;

  const [payload, signature] = match[1].split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  const { uid, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
  if (Date.now() > exp) return null;

  // cada consulta confirma que el usuario todavía figura en la base.
  const [user] = await sql`select id, username, name from users where id = ${uid}`;
  return user ?? null;
}
