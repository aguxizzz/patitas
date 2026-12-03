// Login for the /admin panel: the signed session cookie (hashing lives in lib/password.js).
// There's no sessions table: the cookie carries the user id and expiry, signed with
// SESSION_SECRET so it can't be forged or edited in the browser.

import { createHmac, timingSafeEqual } from 'node:crypto';
import { sql } from './db.js';

const COOKIE = 'patitas_session';
// 30 days: the owners use the panel from their phones and shouldn't log in every time
const SESSION_DAYS = 30;

function secret() {
  const value = process.env.SESSION_SECRET;
  // A short secret would make the signature guessable
  if (!value || value.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  return value;
}

function sign(payload) {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

/** Set-Cookie value that logs this user in. */
export function sessionCookie(userId) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + SESSION_DAYS * 864e5 })).toString('base64url');
  // HttpOnly: page scripts can't read it. SameSite=Lax: not sent on requests started by other sites.
  // Secure: https only. Browsers make an exception for http://localhost, so local dev still works
  return `${COOKIE}=${payload}.${sign(payload)}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${SESSION_DAYS * 86400}`;
}

export function clearedCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`;
}

/** The logged-in user ({ id, username, name }) or null if the cookie is missing, forged or expired. */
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

  // Looked up every time so deleting a user from the table logs them out right away
  const [user] = await sql`select id, username, name from users where id = ${uid}`;
  return user ?? null;
}
