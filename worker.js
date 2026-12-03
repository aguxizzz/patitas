// Entry point of the Cloudflare Worker. wrangler.jsonc only sends "/", "/api/*" and "/fotos/*" here:
// "/" is the home page rendered from the database, /api/<name> goes to api/<name>.js and
// /fotos/<key> streams a photo from KV. Anything else falls back to public/.

import page from './api/page.js';
import animals from './api/animals.js';
import sales from './api/sales.js';
import session from './api/session.js';
import settings from './api/settings.js';
import upload from './api/upload.js';
import { servePhoto } from './lib/storage.js';

const API = { animals, sales, session, settings, upload };

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === '/') return await page.fetch(request);
      if (pathname.startsWith('/fotos/')) return await servePhoto(pathname.slice('/fotos/'.length));

      const api = pathname.match(/^\/api\/([\w-]+)$/);
      // hasOwn so a path like /api/toString can't reach a prototype method
      if (api && Object.hasOwn(API, api[1])) return await API[api[1]].fetch(request);
      if (api) return new Response('Not found', { status: 404 });

      return env.ASSETS.fetch(request);
    } catch (cause) {
      // Logged to the Worker's logs in the Cloudflare dashboard; the visitor only sees a short message
      console.error(cause);
      return new Response('Error interno', { status: 500 });
    }
  },
};
