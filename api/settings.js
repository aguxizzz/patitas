// atiende la pestaña «ajustes» del panel. GET consulta los valores y PATCH los guarda.
// settings tiene una fila por ajuste. api/page.js lee esos valores al armar la página pública.

import { sql } from '../lib/db.js';
import { json, error, readJson } from '../lib/http.js';
import { currentUser } from '../lib/auth.js';
import { validateSettings } from '../lib/models.js';

/** reúne los ajustes en un objeto y usa '' para los que todavía no se guardaron. */
async function readSettings() {
  const rows = await sql`select key, value from settings`;
  return { whatsapp: '', mercadopago: '', ...Object.fromEntries(rows.map((row) => [row.key, row.value])) };
}

export default {
  async fetch(request) {
    if (!(await currentUser(request))) return error('Tenés que iniciar sesión', 401);

    if (request.method === 'GET') return json({ settings: await readSettings() });

    if (request.method === 'PATCH') {
      const { data, error: message } = validateSettings(await readJson(request));
      if (message) return error(message);
      // el primer guardado crea la fila. si ya existe, se reemplaza su valor.
      for (const [key, value] of Object.entries(data)) {
        await sql`
          insert into settings (key, value) values (${key}, ${value})
          on conflict (key) do update set value = excluded.value, updated_at = datetime('now')`;
      }
      return json({ settings: await readSettings() });
    }

    return error('Método no permitido', 405);
  },
};
