// Database access for every route in api/, on Cloudflare D1 (SQLite). Queries are written as
// sql`... ${value}`, so values always travel as bound parameters and never get pasted into the SQL.

import { env } from 'cloudflare:workers';

/** D1 only takes null, numbers, strings and bytes: booleans become 1/0 and undefined becomes null. */
function param(value) {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

/** Runs a query and returns its rows (an empty array for inserts or deletes without "returning"). */
export async function sql(strings, ...values) {
  const { results } = await env.DB.prepare(strings.join('?')).bind(...values.map(param)).all();
  return results;
}

// Column names come from the validated objects in lib/models.js, never from the request,
// so it's safe to put them in the SQL text. Values still go as parameters

/** Inserts one row from a { column: value } object and returns it as stored. */
export async function insert(table, data) {
  const columns = Object.keys(data);
  const query = `insert into ${table} (${columns.join(', ')}) values (${columns.map(() => '?').join(', ')}) returning *`;
  const { results } = await env.DB.prepare(query).bind(...Object.values(data).map(param)).all();
  return results[0];
}

/** Updates the columns in `data` for one id, also bumps updated_at, and returns the row. */
export async function update(table, id, data) {
  const columns = Object.keys(data);
  const query = `update ${table} set ${columns.map((column) => `${column} = ?`).join(', ')},
    updated_at = datetime('now') where id = ? returning *`;
  const { results } = await env.DB.prepare(query).bind(...Object.values(data).map(param), id).all();
  return results[0];
}
