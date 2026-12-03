// Caps login attempts per IP, so nobody can sit on /admin guessing passwords.
// Attempts live in D1 (login_attempts) because each Worker instance has its own memory:
// a counter in a variable would reset whenever another instance answers.

import { sql } from './db.js';

// 5 tries every 15 minutes is plenty for an owner who mistypes, and far too slow for guessing
export const MAX_ATTEMPTS = 5;
const WINDOW_SECONDS = 15 * 60;

/**
 * The visitor's IP. Cloudflare sets cf-connecting-ip itself (a value sent by the browser is
 * replaced), so it can't be spoofed to dodge the limit. Locally there's no such header.
 */
export function clientIp(request) {
  return request.headers.get('cf-connecting-ip') || 'local';
}

/**
 * Minutes until this IP can try again, or 0 if it has `allowed` or fewer attempts in the window.
 * It looks at the attempt right past the allowance: when that one leaves the window, so does the lock.
 */
export async function minutesLocked(ip, allowed = MAX_ATTEMPTS - 1) {
  // created_at is 'YYYY-MM-DD HH:MM:SS' in UTC; unixepoch() turns it into seconds to do the math in JS
  const [row] = await sql`
    select unixepoch(created_at) as at
    from login_attempts
    where ip = ${ip} and created_at > datetime('now', ${`-${WINDOW_SECONDS} seconds`})
    order by created_at desc, id desc
    limit 1 offset ${allowed}
  `;
  if (!row) return 0;
  const secondsLeft = row.at + WINDOW_SECONDS - Date.now() / 1000;
  return Math.max(1, Math.ceil(secondsLeft / 60));
}

/** Saves an attempt before the password is checked, and drops rows nobody needs anymore. */
export async function recordAttempt(ip) {
  await sql`insert into login_attempts (ip) values (${ip})`;
  // Cleanup piggybacks on logins instead of a cron; the table only ever holds a few rows
  await sql`delete from login_attempts where created_at < datetime('now', '-1 day')`;
}

/** A correct password wipes the IP's attempts, so earlier typos don't count against the next login. */
export async function clearAttempts(ip) {
  await sql`delete from login_attempts where ip = ${ip}`;
}
