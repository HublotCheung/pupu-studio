/* Hublot_Cheung */
/**
 * Minimal API-key proxy + static server for Pupu Studio.
 * Usage:
 *   UPSTREAM_BASE_URL=https://api.openai.com/v1 \
 *   UPSTREAM_API_KEY=sk-... \
 *   UPSTREAM_AUTH_STYLE=bearer \
 *   PORT=8787 node server/proxy.mjs
 *
 * Frontend: Settings -> API proxy URL -> http://localhost:8787/api/proxy
 * UPSTREAM_AUTH_STYLE: bearer | x-api-key | query-key
 * The real API key stays in server environment variables only.
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const PORT = Number(process.env.PORT || 8787);
const DIST = resolve(process.cwd(), 'dist');
const PREFIX = '/api/proxy';
const UPSTREAM_BASE_URL = (process.env.UPSTREAM_BASE_URL || '').replace(/\/+$/, '');
const UPSTREAM_API_KEY = process.env.UPSTREAM_API_KEY || '';
const AUTH_STYLE = process.env.UPSTREAM_AUTH_STYLE || 'bearer';
const WATERMARK = 'Hublot_Cheung';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.zip': 'application/zip',
  '.mid': 'audio/midi',
};

const HOST=process.env.HOST||'127.0.0.1';
const allowedOrigins=new Set([`http://localhost:${PORT}`,`http://127.0.0.1:${PORT}`,'https://hublotcheung.github.io',...(process.env.STUDIO_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean)]);
function corsHeaders(origin) {
  return {
    ...(allowedOrigins.has(origin)?{'Access-Control-Allow-Origin':origin}:{}),
    'Vary':'Origin',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, anthropic-version',
  };
}

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolveBody(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function handleProxy(req, res, url) {
  const origin=req.headers.origin;
  if(origin&&!allowedOrigins.has(origin)){res.writeHead(403);res.end();return;}
  const cors=corsHeaders(origin);
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {...cors,'Access-Control-Allow-Private-Network':'true'});
    res.end();
    return;
  }
  if (!UPSTREAM_BASE_URL) {
    res.writeHead(503, { 'Content-Type': 'application/json', ...cors });
    res.end(JSON.stringify({ error: 'UPSTREAM_BASE_URL is not configured on the proxy server' }));
    return;
  }
  const strippedPath = url.pathname.slice(PREFIX.length) || '/';
  if(req.method!=='POST'||(!['/v1/messages','/chat/completions'].includes(strippedPath)&&!/^\/models\/[A-Za-z0-9._-]+:generateContent$/.test(strippedPath))){res.writeHead(404,cors);res.end();return;}
  let target = UPSTREAM_BASE_URL+(UPSTREAM_BASE_URL.endsWith('/v1')&&strippedPath==='/v1/messages'?'/messages':strippedPath);
  if (AUTH_STYLE === 'query-key' && UPSTREAM_API_KEY) {
    target += `${target.includes('?') ? '&' : '?'}key=${encodeURIComponent(UPSTREAM_API_KEY)}`;
  }
  const headers = {};
  for (const [key, value] of Object.entries(req.headers)) {
    const lower = key.toLowerCase();
    if (!['content-type','anthropic-version'].includes(lower)) continue;
    if (value !== undefined) headers[key] = value;
  }
  if (AUTH_STYLE === 'bearer' && UPSTREAM_API_KEY) {
    headers.Authorization = `Bearer ${UPSTREAM_API_KEY}`;
  } else if (AUTH_STYLE === 'x-api-key' && UPSTREAM_API_KEY) {
    headers['x-api-key'] = UPSTREAM_API_KEY;
    if (!headers['anthropic-version']) headers['anthropic-version'] = '2023-06-01';
  }
  try {
    const body = ['GET', 'HEAD'].includes(req.method || 'GET') ? undefined : await readBody(req);
    const upstream = await fetch(target, { method: req.method, headers, body,redirect:'error',signal:AbortSignal.timeout(115000) });
    const arrayBuffer = await upstream.arrayBuffer();
    const responseHeaders = {
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
      ...cors,
    };
    res.writeHead(upstream.status, responseHeaders);
    res.end(Buffer.from(arrayBuffer));
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json', ...cors });
    res.end(JSON.stringify({ error:'bridge_upstream' }));
  }
}

function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/' || pathname === '') {
    res.writeHead(302, { Location: '/pupu-studio/' });
    res.end();
    return;
  }
  if (pathname.startsWith('/pupu-studio')) {
    pathname = pathname.slice('/pupu-studio'.length) || '/';
  }
  let filePath = join(DIST, pathname.replace(/^\/+/, ''));
  if (!filePath.startsWith(DIST)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (existsSync(filePath) && statSync(filePath).isDirectory()) filePath = join(filePath, 'index.html');
  if (!existsSync(filePath)) {
    if (!extname(pathname)) filePath = join(DIST, 'index.html');
    else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end(`Not found — ${WATERMARK}`);
      return;
    }
  }
  const ext = extname(filePath).toLowerCase();
  const content = readFileSync(filePath);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  res.end(content);
}

createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === PREFIX || url.pathname.startsWith(`${PREFIX}/`)) {
    await handleProxy(req, res, url);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    res.end('Method Not Allowed');
    return;
  }
  serveStatic(req, res, url);
}).listen(PORT, HOST, () => {
  console.log(`[proxy] Pupu Studio server (${WATERMARK}) listening on http://localhost:${PORT}/pupu-studio/`);
  console.log(`[proxy] API proxy endpoint: http://localhost:${PORT}${PREFIX} -> ${UPSTREAM_BASE_URL || '(set UPSTREAM_BASE_URL)'}`);
});
