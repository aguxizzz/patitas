// conecta las rutas del servidor con la base d1 de cloudflare.
// sql separa la consulta de sus datos. d1 recibe los valores por separado, en lugar de leerlos como instrucciones.

import { env } from 'cloudflare:workers';

/** adapta los valores a d1. true y false pasan a 1 y 0, y undefined pasa a null. */
function param(value) {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

/** devuelve las filas que produjo la consulta. una escritura sin returning devuelve una lista vacía. */
export async function sql(strings, ...values) {
  const { results } = await env.DB.prepare(strings.join('?')).bind(...values.map(param)).all();
  return results;
}

// los nombres de tabla y columna salen del código y de los objetos armados por la validación.
// los valores de los formularios siempre se pasan por separado como parámetros.

/** agrega una fila y devuelve los datos tal como quedaron guardados. */
export async function insert(table, data) {
  const columns = Object.keys(data);
  const query = `insert into ${table} (${columns.join(', ')}) values (${columns.map(() => '?').join(', ')}) returning *`;
  const { results } = await env.DB.prepare(query).bind(...Object.values(data).map(param)).all();
  return results[0];
}

/** modifica una fila por su id, actualiza updated_at y devuelve la fila guardada. */
export async function update(table, id, data) {
  const columns = Object.keys(data);
  const query = `update ${table} set ${columns.map((column) => `${column} = ?`).join(', ')},
    updated_at = datetime('now') where id = ? returning *`;
  const { results } = await env.DB.prepare(query).bind(...Object.values(data).map(param), id).all();
  return results[0];
}
