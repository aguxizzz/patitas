// Password hashing with scrypt, apart from lib/auth.js so scripts/create-user.js can hash in Node
// without pulling in the database (which only exists inside the Worker).

import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

// scrypt is slow on purpose, so leaked hashes are hard to brute-force. Node's default cost
// (N = 2^14) takes ~40 ms of CPU, and the Workers free plan allows 10 ms per request, so new
// hashes use 2^12 (~10 ms). Logins are also capped per IP (lib/login-limit.js)
const COST = 2 ** 12;

/** Returns "scrypt:N:salt:hash" (hex), carrying the cost so it can change without breaking old hashes. */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64, { N: COST });
  return `scrypt:${COST}:${salt.toString('hex')}:${hash.toString('hex')}`;
}

/** Checks a password against a stored hash: the format above, or the older "salt:hash" made with N = 2^14. */
export async function checkPassword(password, stored) {
  const parts = stored.split(':');
  const [cost, saltHex, hashHex] = parts.length === 4 ? [Number(parts[1]), parts[2], parts[3]] : [2 ** 14, ...parts];
  const hash = await scryptAsync(password, Buffer.from(saltHex, 'hex'), 64, { N: cost });
  // Constant-time compare, so response time doesn't leak how many bytes matched
  return timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}
