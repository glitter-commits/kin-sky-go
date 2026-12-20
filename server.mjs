/**
 * Local static server for the built app.
 * Binds to 127.0.0.1 only. This is not a public host.
 * A phone can install the home-screen app only after the build is served over HTTPS.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const host = '127.0.0.1';
const port = Number(process.env.PORT || 8765);
const root = resolve('dist');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const noCache = new Set(['/sw.js', '/index.html', '/asset-manifest.json', '/manifest.webmanifest']);

function safePath(urlPath) {
  let decoded = '/';
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0]);
  } catch {
    return null;
  }
  if (!decoded.startsWith('/')) return null;
  const rel = normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '');
  const abs = resolve(root, `.${rel}`);
  if (abs !== root && !abs.startsWith(root + '/')) return null;
  return abs;
}

function sendFile(req, res, abs) {
  const type = types[extname(abs)] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' };
  const urlPath = new URL(req.url, 'http://127.0.0.1').pathname;
  headers['Cache-Control'] = noCache.has(urlPath) ? 'no-cache' : 'public, max-age=3600';
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(abs).pipe(res);
}

const server = createServer((req, res) => {
  if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) {
    res.writeHead(405);
    res.end();
    return;
  }
  const url = new URL(req.url, 'http://127.0.0.1');
  let abs = safePath(url.pathname);
  if (!abs) {
    res.writeHead(400);
    res.end('Bad path');
    return;
  }
  const missing = !existsSync(abs) || statSync(abs).isDirectory();
  if (missing) {
    const accept = req.headers.accept || '';
    if (url.pathname === '/' || accept.includes('text/html')) {
      abs = join(root, 'index.html');
    }
  }
  if (!abs || !existsSync(abs) || statSync(abs).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  sendFile(req, res, abs);
});

server.listen(port, host, () => {
  console.log(`Kin & Sky local build at http://${host}:${port}`);
});
