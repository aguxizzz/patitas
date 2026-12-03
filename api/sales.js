// recibe las solicitudes del panel sobre ventas solidarias. hace falta iniciar sesión.
// GET lista, POST crea, PATCH ?id= edita y DELETE ?id= borra una venta por identificador.

import { sql, insert, update } from '../lib/db.js';
import { json, error, readJson } from '../lib/http.js';
import { currentUser } from '../lib/auth.js';
import { validateSale, today } from '../lib/models.js';
import { deletePhoto } from '../lib/storage.js';

/** sqlite guarda visible como 1 o 0. el panel recibe true o false. */
const withBoolean = (sale) => ({ ...sale, visible: sale.visible === 1 });

export default {
  async fetch(request) {
    if (!(await currentUser(request))) return error('Tenés que iniciar sesión', 401);

    const id = Number(new URL(request.url).searchParams.get('id'));
    const method = request.method;

    if (method === 'GET') {
      // las ventas pasadas quedan abajo. entre las demás, las fechadas aparecen primero.
      // today() usa la fecha argentina tanto en el panel como en la página pública.
      const sales = await sql`
        select * from sales
        order by sale_date < ${today()} nulls first, sale_date asc nulls last, created_at desc`;
      return json({ sales: sales.map(withBoolean) });
    }

    if (method === 'POST') {
      const { data, error: message } = validateSale(await readJson(request));
      if (message) return error(message);
      const sale = await insert('sales', data);
      return json({ sale: withBoolean(sale) }, 201);
    }

    if (!Number.isInteger(id) || id <= 0) return error('Falta el id');
    const [current] = await sql`select * from sales where id = ${id}`;
    if (!current) return error('Esa venta ya no existe', 404);

    if (method === 'PATCH') {
      const body = await readJson(request);

      // el interruptor de la lista envía solo visible para mostrar u ocultar una venta.
      if (body && Object.keys(body).length === 1 && 'visible' in body) {
        const sale = await update('sales', id, { visible: body.visible === true });
        return json({ sale: withBoolean(sale) });
      }

      const { data, error: message } = validateSale(body);
      if (message) return error(message);
      const sale = await update('sales', id, data);
      if (current.photo_url !== sale.photo_url) await deletePhoto(current.photo_url);
      return json({ sale: withBoolean(sale) });
    }

    if (method === 'DELETE') {
      await sql`delete from sales where id = ${id}`;
      await deletePhoto(current.photo_url);
      return json({ ok: true });
    }

    return error('Método no permitido', 405);
  },
};
