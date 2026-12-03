// recibe las solicitudes del panel sobre animales. hace falta iniciar sesión.
// GET lista, POST crea, PATCH ?id= edita por identificador y DELETE ?id= borra el registro indicado.

import { sql, insert, update } from '../lib/db.js';
import { json, error, readJson } from '../lib/http.js';
import { currentUser } from '../lib/auth.js';
import { validateAnimal, today } from '../lib/models.js';
import { deletePhoto } from '../lib/storage.js';

/** adopted_on conserva la fecha de adopción. si el animal vuelve a estar disponible, la fecha se borra. */
function adoptedOn(status, previous) {
  if (status !== 'adoptado') return null;
  return previous ?? today();
}

export default {
  async fetch(request) {
    if (!(await currentUser(request))) return error('Tenés que iniciar sesión', 401);

    const id = Number(new URL(request.url).searchParams.get('id'));
    const method = request.method;

    if (method === 'GET') {
      // primero aparecen los disponibles y después los adoptados, con las adopciones más recientes arriba.
      const animals = await sql`
        select * from animals
        order by status = 'adoptado', adopted_on desc nulls first, created_at desc`;
      return json({ animals });
    }

    if (method === 'POST') {
      const { data, error: message } = validateAnimal(await readJson(request));
      if (message) return error(message);
      if (!data.born_on) return error('Falta la edad');

      const animal = await insert('animals', { ...data, adopted_on: adoptedOn(data.status, null) });
      return json({ animal }, 201);
    }

    if (!Number.isInteger(id) || id <= 0) return error('Falta el id');
    const [current] = await sql`select * from animals where id = ${id}`;
    if (!current) return error('Ese animal ya no existe', 404);

    if (method === 'PATCH') {
      const body = await readJson(request);

      // el interruptor de la lista envía solo el estado. la ficha completa se edita en el formulario.
      if (body && Object.keys(body).length === 1 && 'status' in body) {
        if (!['disponible', 'adoptado'].includes(body.status)) return error('Estado inválido');
        const animal = await update('animals', id, {
          status: body.status,
          adopted_on: adoptedOn(body.status, current.adopted_on),
        });
        return json({ animal });
      }

      const { data, error: message } = validateAnimal(body);
      if (message) return error(message);
      const animal = await update('animals', id, {
        ...data,
        born_on: data.born_on ?? current.born_on,
        adopted_on: adoptedOn(data.status, current.adopted_on),
      });
      // se borra la foto anterior después de guardar la ficha con la nueva.
      if (current.photo_url !== animal.photo_url) await deletePhoto(current.photo_url);
      return json({ animal });
    }

    if (method === 'DELETE') {
      await sql`delete from animals where id = ${id}`;
      await deletePhoto(current.photo_url);
      return json({ ok: true });
    }

    return error('Método no permitido', 405);
  },
};
