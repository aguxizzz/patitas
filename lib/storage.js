// Photo storage in the Workers KV namespace bound as PHOTOS (wrangler.jsonc). KV instead of R2
// because R2 asks for a card even on the free plan, and the school's account has none. The Worker
// serves the photos at /fotos/<key>, so photo_url stays the same if the domain changes.
// In local dev wrangler simulates the namespace on disk (.wrangler/).

import { env } from 'cloudflare:workers';

// Only photos uploaded from the panel live under these folders. Deleting is limited to them,
// so removing an animal never deletes one of the group's original photos
const FOLDERS = ['animales', 'ventas'];

/** Saves an image and returns the URL to store in photo_url. `folder` is 'animales' or 'ventas'. */
export async function savePhoto(folder, bytes, contentType) {
  if (!FOLDERS.includes(folder)) throw new Error(`Unknown folder ${folder}`);
  const extension = contentType === 'image/webp' ? 'webp' : 'jpg';
  const key = `${folder}/${crypto.randomUUID()}.${extension}`;
  // KV has no content-type of its own, so it rides along as metadata for servePhoto
  await env.PHOTOS.put(key, bytes, { metadata: { contentType } });
  return `/fotos/${key}`;
}

/** Deletes a photo the panel uploaded. Anything else (originals, empty) is ignored. Never throws. */
export async function deletePhoto(url) {
  if (!url?.startsWith('/fotos/')) return;
  const key = url.slice('/fotos/'.length);
  if (!FOLDERS.some((folder) => key.startsWith(`${folder}/`))) return;
  try {
    await env.PHOTOS.delete(key);
  } catch {
    // A leftover file only costs a few KB; not worth failing the save over it
  }
}

/** Response for /fotos/<key>: the image from KV, or a 404. */
export async function servePhoto(key) {
  // cacheTtl keeps the photo in the edge location's cache for a day; keys never change content
  const { value, metadata } = key
    ? await env.PHOTOS.getWithMetadata(decodeURIComponent(key), { type: 'stream', cacheTtl: 86400 })
    : { value: null };
  if (!value) return new Response('Not found', { status: 404 });
  return new Response(value, {
    headers: {
      // The seed originals are uploaded with the CLI and carry no metadata; they are all JPEG
      'Content-Type': metadata?.contentType ?? 'image/jpeg',
      // Every upload gets a new name and a file never changes, so browsers can keep it a year
      // and a second visit doesn't hit the Worker for photos at all
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
