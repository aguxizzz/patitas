// entrada del servidor de patitas. la dirección pedida decide qué código responde.
// / arma la página pública, /api/ comunica el panel con el servidor y /fotos/ entrega las imágenes guardadas en kv.
// el resto se busca en public/, que contiene archivos listos para enviar al navegador.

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
      // Object.hasOwn limita las rutas a las que anotamos en API, incluso si el nombre coincide con un método de javascript.
      if (api && Object.hasOwn(API, api[1])) return await API[api[1]].fetch(request);
      if (api) return new Response('Not found', { status: 404 });

      return env.ASSETS.fetch(request);
    } catch (cause) {
      // el detalle queda en los registros de cloudflare. el navegador recibe un mensaje breve.
      console.error(cause);
      return new Response('Error interno', { status: 500 });
    }
  },
};
