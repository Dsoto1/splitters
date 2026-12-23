#!/usr/bin/env node
/**
 * serve.mjs [port]: shows the stand-in page of the menu's new design (page.mjs) on 127.0.0.1, 5388 unless said otherwise, for
 * tools/dev/menuCompare.mjs. A changed stylesheet shows at the next load; after a change to page.mjs start it again.
 * FONTS: a folder holding the two typefaces while packages/client doesn't have them yet (@fontsource/barlow-condensed, ibm-plex-mono).
 */
import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { html } from './page.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const CLIENT = fileURLToPath(new URL('../../../packages/client/', import.meta.url));
const INSTALLED = join(CLIENT, 'node_modules/@fontsource');
const FONTS = {
  bc700: 'barlow-condensed-latin-700-normal.woff2',
  bc900i: 'barlow-condensed-latin-900-italic.woff2',
  pm600: 'ibm-plex-mono-latin-600-normal.woff2',
  b600: 'barlow-latin-600-normal.woff2',
};
const TYPES = { '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

/** The file of that name anywhere under a folder. */
function find(dir, name) {
  if (!dir || !existsSync(dir)) return null;
  const hit = readdirSync(dir, { recursive: true }).find((f) => String(f).endsWith(name));
  return hit ? join(dir, String(hit)) : null;
}

/** A file of the stand-in's own folder or of the client's public one; nothing outside them. */
function fileFor(url) {
  const font = /^\/font\/(\w+)\.woff2$/.exec(url)?.[1];
  if (font) return FONTS[font] ? (find(process.env.FONTS, FONTS[font]) ?? find(INSTALLED, FONTS[font])) : null;
  const rel = normalize(url).replace(/^[/\\]+/, '');
  if (rel.startsWith('..')) return null;
  return [join(HERE, rel), join(CLIENT, 'public', rel)].find((f) => existsSync(f) && statSync(f).isFile()) ?? null;
}

const port = Number(process.argv[2] ?? 5388);
createServer((req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (url === '/') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(html);
  const file = fileFor(url);
  if (!file) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`stand-in on http://127.0.0.1:${port}`));
