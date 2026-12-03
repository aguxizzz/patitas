// Animals for the panel (login required). GET lists all of them, POST creates one,
// PATCH ?id= updates one (or just its status, for the "adoptado" switch), DELETE ?id= removes it.

import { sql, insert, update } from '../lib/db.js';
import { json, error, readJson } from '../lib/http.js';
import { currentUser } from '../lib/auth.js';
import { validateAnimal, today } from '../lib/models.js';
import { deletePhoto } from '../lib/storage.js';

/** adopted_on follows the status: set the first time it's marked adopted, cleared if it goes back. */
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
      // Available first (newest on top), then adopted, newest adoption on top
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

      // Quick status change from the list, without sending the whole animal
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
      // The old photo is only removed once the new one is saved, so a failed save never leaves it without one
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
