// Caps login attempts per IP, so nobody can sit on /admin guessing passwords.
// Attempts live in Postgres (login_attempts) because Vercel functions don't share memory
// between requests: a counter in a variable would reset on every cold start.

import { sql } from './db.js';

// 5 tries every 15 minutes is plenty for an owner who mistypes, and far too slow for guessing
export const MAX_ATTEMPTS = 5;
const WINDOW = '15 minutes';

/**
 * The visitor's IP. On Vercel x-forwarded-for is set by the platform (a value sent by the
 * browser is replaced), so it can't be spoofed to dodge the limit. Locally there's no proxy.
 */
export function clientIp(request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
}

/**
 * Minutes until this IP can try again, or 0 if it has `allowed` or fewer attempts in the window.
 * It looks at the attempt right past the allowance: when that one leaves the window, so does the lock.
 */
export async function minutesLocked(ip, allowed = MAX_ATTEMPTS - 1) {
  const [row] = await sql`
    select ceil(extract(epoch from created_at + ${WINDOW}::interval - now()) / 60)::int as minutes
    from login_attempts
    where ip = ${ip} and created_at > now() - ${WINDOW}::interval
    order by created_at desc
    offset ${allowed} limit 1
  `;
  return row ? Math.max(1, row.minutes) : 0;
}

/** Saves an attempt before the password is checked, and drops rows nobody needs anymore. */
export async function recordAttempt(ip) {
  await sql`insert into login_attempts (ip) values (${ip})`;
  // Cleanup piggybacks on logins instead of a cron; the table only ever holds a few rows
  await sql`delete from login_attempts where created_at < now() - interval '1 day'`;
}

/** A correct password wipes the IP's attempts, so earlier typos don't count against the next login. */
export async function clearAttempts(ip) {
  await sql`delete from login_attempts where ip = ${ip}`;
}
