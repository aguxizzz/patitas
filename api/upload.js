// Photo upload for the panel (login required). The browser already shrank the photo to a WebP or
// JPEG (public/admin/admin.js), so it arrives as the raw request body and goes straight to storage.
// Returns { url } for the animal or sale form to save.

import { json, error } from '../lib/http.js';
import { currentUser } from '../lib/auth.js';
import { savePhoto } from '../lib/storage.js';

// The panel sends ~200-500 KB. Vercel rejects bodies over 4.5 MB anyway; this keeps it well under
const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = ['image/webp', 'image/jpeg'];

export default {
  async fetch(request) {
    if (request.method !== 'POST') return error('Método no permitido', 405);
    if (!(await currentUser(request))) return error('Tienes que iniciar sesión', 401);

    const folder = new URL(request.url).searchParams.get('folder');
    if (!['animales', 'ventas'].includes(folder)) return error('Carpeta inválida');

    const type = request.headers.get('content-type');
    if (!TYPES.includes(type)) return error('La foto tiene que ser WebP o JPEG');

    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length === 0) return error('La foto llegó vacía');
    if (bytes.length > MAX_BYTES) return error('La foto es demasiado grande');

    try {
      return json({ url: await savePhoto(folder, bytes, type) }, 201);
    } catch (cause) {
      console.error(cause);
      return error('No se pudo guardar la foto, prueba de nuevo', 502);
    }
  },
};
