// Local server that behaves like the Vercel deployment: files from public/, "/" rendered by
// api/page.js and /api/<name> handled by api/<name>.js. Run with `npm run dev`.

import http from 'node:http';
import { Readable } from 'node:stream';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const PORT = Number(process.env.PORT ?? 3000);
const ROOT = process.cwd();
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json',
};

/** Hands the request to an api/ module, converting Node's req/res to the Web Request/Response it expects. */
async function runFunction(name, req, res) {
  const file = path.join(ROOT, 'api', `${name}.js`);
  try {
    await stat(file);
  } catch {
    res.writeHead(404).end('Not found');
    return;
  }

  const { default: handler } = await import(file);
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const request = new Request(`http://localhost:${PORT}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: hasBody ? Readable.toWeb(req) : undefined,
    // Required by Node's fetch whenever the body is a stream
    duplex: hasBody ? 'half' : undefined,
  });

  const response = await handler.fetch(request);
  const headers = Object.fromEntries(response.headers);
  // Object.fromEntries would merge several Set-Cookie headers into one
  const cookies = response.headers.getSetCookie();
  if (cookies.length) headers['set-cookie'] = cookies;
  res.writeHead(response.status, headers);
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function serveStatic(urlPath, res) {
  // path.normalize + the startsWith check keep "../" from reading files outside public/
  let file = path.join(ROOT, 'public', path.normalize(decodeURIComponent(urlPath)));
  if (!file.startsWith(path.join(ROOT, 'public'))) return res.writeHead(403).end();
  try {
    if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  try {
    if (pathname === '/') return await runFunction('page', req, res);
    const api = pathname.match(/^\/api\/([\w-]+)$/);
    if (api) return await runFunction(api[1], req, res);
    // Vercel serves /admin from public/admin/index.html; mirror its trailing-slash handling
    if (pathname === '/admin') return res.writeHead(308, { Location: '/admin/' }).end();
    return await serveStatic(pathname, res);
  } catch (cause) {
    console.error(cause);
    if (!res.headersSent) res.writeHead(500);
    res.end('Error interno');
  }
}).listen(PORT, () => console.log(`Patitas en http://localhost:${PORT} (panel en /admin/)`));
