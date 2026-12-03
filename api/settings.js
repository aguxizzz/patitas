// Site settings for the panel's "Ajustes" tab (login required): GET returns them, PATCH saves them.
// Stored as key/value rows in the settings table; the public page reads them in api/page.js.

import { sql } from '../lib/db.js';
import { json, error, readJson } from '../lib/http.js';
import { currentUser } from '../lib/auth.js';
import { validateSettings } from '../lib/models.js';

/** All rows as one object, { whatsapp: '549...', mercadopago: 'patitas.adv' }, with '' for the ones never saved. */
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
      // Upsert each key, so the first save creates the row and later ones overwrite it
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
