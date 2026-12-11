#!/usr/bin/env node
/** Local lab server with response compression; not a production service. */
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { brotliCompressSync, gzipSync, constants } from 'node:zlib';
import { parseArgs } from 'node:util';
const { values } = parseArgs({ options: { help: { type: 'boolean', short: 'h' }, root: { type: 'string', default: 'dist' }, port: { type: 'string', default: '8135' } } });
if (values.help) { console.log('Usage: node tools/qa/serve-compressed.mjs [--root dist] [--port 8135]'); process.exit(0); }
const root = path.resolve(values.root);
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const cache = new Map();
async function read(filename) {
  const stat = await fs.stat(filename);
  const key = filename + ':' + stat.mtimeMs;
  if (cache.has(key)) return cache.get(key);
  const raw = await fs.readFile(filename);
  const compress = /\.(html|css|js|json|svg|txt|xml)$/.test(filename) && raw.length > 512;
  const entry = { raw, br: compress ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }) : null, gzip: compress ? gzipSync(raw, { level: 6 }) : null };
  cache.set(key, entry);
  return entry;
}
const server = http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    let filename = path.resolve(root, '.' + pathname);
    if (filename !== root && !filename.startsWith(root + path.sep)) { response.writeHead(403); response.end(); return; }
    let stat;
    try { stat = await fs.stat(filename); } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      filename += '.html';
      stat = await fs.stat(filename);
    }
    if (stat.isDirectory()) filename = path.join(filename, 'index.html');
    const entry = await read(filename);
    const accept = request.headers['accept-encoding'] ?? '';
    const encoding = entry.br && /\bbr\b/.test(accept) ? 'br' : entry.gzip && /\bgzip\b/.test(accept) ? 'gzip' : null;
    const body = encoding ? entry[encoding] : entry.raw;
    response.writeHead(200, {
      'Content-Type': mime[path.extname(filename)] ?? 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': /\.(html|json)$/.test(filename) ? 'no-cache' : 'public,max-age=31536000,immutable',
      'Vary': 'Accept-Encoding',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...(encoding ? { 'Content-Encoding': encoding } : {}),
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain' });
    response.end(error.code === 'ENOENT' ? 'Not found' : 'Local lab server error');
  }
});
server.listen(Number(values.port), '127.0.0.1', () => console.log(`Compressed lab server: http://127.0.0.1:${values.port} from ${root}`));
