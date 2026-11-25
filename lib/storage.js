// Photo storage: uploads go to the Cloudflare R2 bucket (S3-compatible API, signed with aws4fetch).
// Without R2 credentials (local work) they're written to public/uploads so the panel still works.

import { AwsClient } from 'aws4fetch';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const {
  R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL,
} = process.env;
const useR2 = Boolean(R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET && R2_PUBLIC_URL);

const r2 = useR2
  ? new AwsClient({ accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, service: 's3', region: 'auto' })
  : null;

const objectUrl = (key) => `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}/${key}`;

// Only photos uploaded from the panel live under these folders. Deleting is limited to them,
// so removing an animal never deletes one of the group's original photos from the bucket
const FOLDERS = ['animales', 'ventas'];

/** Saves an image and returns its public URL. `folder` is 'animales' or 'ventas'. */
export async function savePhoto(folder, bytes, contentType) {
  if (!FOLDERS.includes(folder)) throw new Error(`Unknown folder ${folder}`);
  const extension = contentType === 'image/webp' ? 'webp' : 'jpg';
  const key = `${folder}/${randomUUID()}.${extension}`;

  if (!useR2) {
    if (process.env.VERCEL) throw new Error('R2 is not configured');
    const file = path.join(process.cwd(), 'public', 'uploads', key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
    return `/uploads/${key}`;
  }

  const response = await r2.fetch(objectUrl(key), {
    method: 'PUT',
    body: bytes,
    headers: {
      'Content-Type': contentType,
      // Each upload gets a new name, so the file never changes and browsers can keep it a year
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
  if (!response.ok) throw new Error(`R2 upload failed: ${response.status}`);
  return `${R2_PUBLIC_URL}/${key}`;
}

/** Deletes a photo the panel uploaded. URLs from anywhere else are ignored. Never throws. */
export async function deletePhoto(url) {
  if (!url || !useR2 || !url.startsWith(`${R2_PUBLIC_URL}/`)) return;
  const key = url.slice(R2_PUBLIC_URL.length + 1);
  if (!FOLDERS.some((folder) => key.startsWith(`${folder}/`))) return;
  try {
    await r2.fetch(objectUrl(key), { method: 'DELETE' });
  } catch {
    // A leftover file only costs a few KB; not worth failing the save over it
  }
}
