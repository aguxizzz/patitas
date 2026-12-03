// recibe fotos que suben las personas con sesión en el panel. admin.js las reduce en el navegador.
// el servidor guarda los bytes de la imagen y devuelve la dirección que usará la ficha de la venta o del animal.

import { json, error } from '../lib/http.js';
import { currentUser } from '../lib/auth.js';
import { savePhoto } from '../lib/storage.js';

// el límite de tamaño se mide en bytes. la compresión del panel suele dejar la foto muy por debajo.
const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = ['image/webp', 'image/jpeg'];

export default {
  async fetch(request) {
    if (request.method !== 'POST') return error('Método no permitido', 405);
    if (!(await currentUser(request))) return error('Tenés que iniciar sesión', 401);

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
      return error('No se pudo guardar la foto, probá de nuevo', 502);
    }
  },
};
