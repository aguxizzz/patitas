// Fundraising sales for the panel (login required). Same shape as api/animals.js:
// GET lists, POST creates, PATCH ?id= updates (or only toggles `visible`), DELETE ?id= removes.

import { sql } from '../lib/db.js';
import { json, error, readJson } from '../lib/http.js';
import { currentUser } from '../lib/auth.js';
import { validateSale } from '../lib/models.js';
import { deletePhoto } from '../lib/storage.js';

export default {
  async fetch(request) {
    if (!(await currentUser(request))) return error('Tienes que iniciar sesión', 401);

    const id = Number(new URL(request.url).searchParams.get('id'));
    const method = request.method;

    if (method === 'GET') {
      // Upcoming ones first by date, undated after them, past ones at the bottom
      const sales = await sql`
        select * from sales
        order by sale_date < current_date nulls first, sale_date asc nulls last, created_at desc`;
      return json({ sales });
    }

    if (method === 'POST') {
      const { data, error: message } = validateSale(await readJson(request));
      if (message) return error(message);
      const [sale] = await sql`insert into sales ${sql(data)} returning *`;
      return json({ sale }, 201);
    }

    if (!Number.isInteger(id) || id <= 0) return error('Falta el id');
    const [current] = await sql`select * from sales where id = ${id}`;
    if (!current) return error('Esa venta ya no existe', 404);

    if (method === 'PATCH') {
      const body = await readJson(request);

      // Show / hide switch from the list
      if (body && Object.keys(body).length === 1 && 'visible' in body) {
        const [sale] = await sql`
          update sales set visible = ${body.visible === true}, updated_at = now()
          where id = ${id} returning *`;
        return json({ sale });
      }

      const { data, error: message } = validateSale(body);
      if (message) return error(message);
      const [sale] = await sql`update sales set ${sql(data)}, updated_at = now() where id = ${id} returning *`;
      if (current.photo_url !== sale.photo_url) await deletePhoto(current.photo_url);
      return json({ sale });
    }

    if (method === 'DELETE') {
      await sql`delete from sales where id = ${id}`;
      await deletePhoto(current.photo_url);
      return json({ ok: true });
    }

    return error('Método no permitido', 405);
  },
};
