// guarda y lee fotos en kv, conectado al servidor con el nombre PHOTOS en wrangler.jsonc.
// las direcciones empiezan en /fotos/ y sirven aunque cambie el dominio. en local, kv se simula en .wrangler/.

import { env } from 'cloudflare:workers';

// animales/ y ventas/ contienen las fotos subidas desde el panel. el borrado se limita a esas carpetas.
const FOLDERS = ['animales', 'ventas'];

/** guarda una imagen y devuelve la ruta que se anota en photo_url. */
export async function savePhoto(folder, bytes, contentType) {
  if (!FOLDERS.includes(folder)) throw new Error(`Unknown folder ${folder}`);
  const extension = contentType === 'image/webp' ? 'webp' : 'jpg';
  const key = `${folder}/${crypto.randomUUID()}.${extension}`;
  // guarda el formato de la imagen junto con los bytes para que servePhoto lo indique al navegador.
  await env.PHOTOS.put(key, bytes, { metadata: { contentType } });
  return `/fotos/${key}`;
}

/** borra una foto subida desde el panel. deja intactas las fotos originales guardadas fuera de esas carpetas. */
export async function deletePhoto(url) {
  if (!url?.startsWith('/fotos/')) return;
  const key = url.slice('/fotos/'.length);
  if (!FOLDERS.some((folder) => key.startsWith(`${folder}/`))) return;
  try {
    await env.PHOTOS.delete(key);
  } catch {
    // si falla el borrado de la foto anterior, la ficha guardada sigue disponible.
  }
}

/** responde con la foto solicitada o con 404 si falta. */
export async function servePhoto(key) {
  // kv puede guardar una copia temporal durante un día. cada nombre identifica una imagen fija.
  const { value, metadata } = key
    ? await env.PHOTOS.getWithMetadata(decodeURIComponent(key), { type: 'stream', cacheTtl: 86400 })
    : { value: null };
  if (!value) return new Response('Not found', { status: 404 });
  return new Response(value, {
    headers: {
      // las fotos originales se cargaron sin datos de formato asociados y son jpeg.
      'Content-Type': metadata?.contentType ?? 'image/jpeg',
      // una foto nueva recibe otro nombre. el navegador puede reutilizar la copia anterior para su dirección.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
