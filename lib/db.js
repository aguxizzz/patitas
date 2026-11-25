// Shared Postgres client for every function in api/. On Vercel the module stays loaded between
// requests, so the connection is reused instead of opened on each call.

import postgres from 'postgres';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set (see .env.example)');
}

// prepare: false because Neon's pooled endpoint (PgBouncer) doesn't keep prepared statements
// between requests. max: 1 is enough for a function that handles one request at a time.
export const sql = postgres(process.env.DATABASE_URL, {
  prepare: false,
  max: 1,
  // Neon wakes up a suspended database in about a second; give it room before failing
  connect_timeout: 15,
  // Dates come back as 'YYYY-MM-DD' strings instead of JS Dates in the server's timezone,
  // which could shift a birth date by one day
  types: {
    date: { to: 1082, from: [1082], serialize: (x) => x, parse: (x) => x },
  },
});
