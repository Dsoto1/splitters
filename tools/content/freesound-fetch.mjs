#!/usr/bin/env node
// Freesound sources for tools/content/sonniss-audio.mjs (sound pass 2, docs/AUDIO.md):
//   node tools/content/freesound-fetch.mjs <folder>
// Downloads the high-quality preview of every Freesound variant in content/sounds.json (a variant's `freesound`: its id)
// to <folder>/freesound/<id>.ogg, the folder sonniss-audio.mjs is then given. Checks each is CC0 on Freesound first.
// The API needs a key: in a cloud session the proxy adds it (FREESOUND_TOKEN=<key> sends one yourself). The previews
// are the sources only: they never go in the repo. A file already there is kept.
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = process.argv[2];
if (!dir) {
  console.error('usage: node tools/content/freesound-fetch.mjs <folder>');
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(join(ROOT, 'content/sounds.json'), 'utf8'));
const ids = new Set();
for (const s of Object.values(manifest.sounds)) for (const v of Array.isArray(s.variants) ? s.variants : []) if (v.freesound) ids.add(v.freesound);
const out = join(dir, 'freesound');
mkdirSync(out, { recursive: true });
const headers = process.env.FREESOUND_TOKEN ? { Authorization: `Token ${process.env.FREESOUND_TOKEN}` } : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const id of ids) {
  const file = join(out, `${id}.ogg`);
  if (existsSync(file) && statSync(file).size > 0) continue;
  let info = null;
  for (let attempt = 0; attempt < 5 && !info; attempt++) {
    const r = await fetch(`https://freesound.org/apiv2/sounds/${id}/?fields=id,name,license,previews`, { headers });
    if (r.ok) info = await r.json();
    else await sleep(30_000); // the API's rate limit
  }
  if (!info) throw new Error(`${id}: the Freesound API refused`);
  if (!/publicdomain\/zero/.test(info.license)) throw new Error(`${id} (${info.name}): licence ${info.license} is not CC0`);
  const audio = await fetch(info.previews['preview-hq-ogg']);
  if (!audio.ok) throw new Error(`${id}: preview ${audio.status}`);
  writeFileSync(file, Buffer.from(await audio.arrayBuffer()));
  console.log(`fetched ${id}.ogg  ${info.name}`);
  await sleep(1500);
}
console.log(`${ids.size} Freesound sources in ${out}`);
