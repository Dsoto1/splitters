#!/usr/bin/env node
/**
 * Puts the phone kit together from one build of the game (made with VITE_TEST_HOOKS=1: test mode is refused on a home address otherwise)
 * and the copies of the map to compare.
 *
 *   node pack.mjs --dist <build> --commit <sha> --rows <rows.json> --out <folder>                      the kit without the game's files:
 *                                              start it with --game <build> --asked <asked.json>, and play it once (drive.mjs)
 *   node pack.mjs … --asked <asked.json>[,more.json] --zip <file>                                      with the files those runs asked for, zipped
 *
 * --lists <sha> --repair <sha>: where the copies' step lists came from, if not from the build's own commit; it is only written down.
 * rows.json: [{ "id", "label", "map": <map.json>, "query"?: "perfoff=…", "note"?: more words for MORE.txt }], the first one is what the others are compared with.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NAME = 'tile-trigger-phone';
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const die = (why) => { console.error(why); process.exit(1); };
for (const k of ['dist', 'commit', 'rows', 'out']) if (!args[k]) die(`--${k} is needed`);
const DIST = path.resolve(args.dist);
const OUT = path.join(path.resolve(args.out), NAME);
const rows = JSON.parse(fs.readFileSync(args.rows, 'utf8'));
const MAP = 'st_johns';

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(HERE, 'kit'), OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'files/maps'));
// Every map is a chunk of its own in a build: the one file in which the copies differ. It says which copy it is as it is read.
const chunks = fs.readdirSync(path.join(DIST, 'assets')).filter((f) => new RegExp(`^${MAP}-[\\w-]{8}\\.js$`).test(f));
if (chunks.length !== 1) die(`${chunks.length} chunks of ${MAP} in ${DIST}`);
for (const r of rows) {
  const m = JSON.parse(fs.readFileSync(path.resolve(path.dirname(args.rows), r.map), 'utf8'));
  const keys = Object.keys(m).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k));
  fs.writeFileSync(path.join(OUT, `files/maps/${r.id}.js`), `globalThis.__phoneCopy=${JSON.stringify(r.id)};const m=JSON.parse(${JSON.stringify(JSON.stringify(m))});${keys.map((k) => `const _${k}=m.${k};`).join('')}export{m as default,${keys.map((k) => `_${k} as ${k}`).join(',')}};`);
}
const from = { build: args.commit, ...(args.lists ? { lists: args.lists } : {}), ...(args.repair ? { repair: args.repair } : {}) };
const kit = { commit: args.commit, from, made: new Date().toISOString(), map: MAP, chunk: `assets/${chunks[0]}`, rows: rows.map(({ id, label, query }) => ({ id, label, file: `maps/${id}.js`, ...(query ? { query } : {}) })), places: JSON.parse(fs.readFileSync(path.join(HERE, 'places.json'), 'utf8')) };

const files = [];
const walk = (rel) => { for (const e of fs.readdirSync(path.join(DIST, rel), { withFileTypes: true })) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(r); else files.push(r); } };
if (args.asked) {
  walk('');
  const all = new Set();
  const absent = new Set();
  for (const f of args.asked.split(',')) {
    const a = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const p of a.asked) all.add(decodeURIComponent(p).slice(1));
    for (const p of a.missing) absent.add(p);
  }
  kit.absent = [...absent].sort();
  // Big folders go in cut down to what was asked for; the rest whole (Safari may ask for a file the browser here didn't).
  const kind = (f) => /(\.high|\.medium|_fparms|_plain)?\.glb$/.exec(f)?.[1] ?? '';
  const stem = (f) => f.replace(/\.glb$/, '').replace(/(\.high|\.medium|_fparms|_plain)$/, '');
  // (Models: every one asked for, in every fineness that was asked for at all: Low asks for the plain ones, a tablet for others too.)
  const models = [...all].filter((f) => /^(characters|models)\/.*\.glb$/.test(f));
  const stems = new Set(models.map(stem));
  const kinds = new Set(models.map(kind));
  const wanted = (f) => stems.has(stem(f)) && kinds.has(kind(f));
  const mapIds = new Set(fs.readdirSync(path.join(args.repo ?? path.join(HERE, '../../../..'), 'maps')).map((f) => f.replace(/\.json$/, '')));
  const CUT = {
    characters: wanted,
    models: (f) => wanted(f) || /^models\/guns\/att_/.test(f),
    props: () => false,
    kit: (f) => /\.webp$/.test(f),
    music: () => false,
    voice: () => false,
    portraits: () => false,
    assets: (f) => !mapIds.has(/^assets\/(.+)-[\w-]{8}\.js$/.exec(f)?.[1]),
  };
  const gone = [...all].filter((f) => !files.includes(f) && !absent.has(`/${f}`));
  if (gone.length) die(`asked for, but not in the build: ${gone.slice(0, 5).join(', ')}`);
  const sizes = new Map();
  for (const f of files) {
    const top = f.includes('/') ? f.split('/')[0] : '(top)';
    if (!all.has(f) && CUT[top] && !CUT[top](f)) continue;
    const to = path.join(OUT, 'files/game', f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(DIST, f), to);
    const s = sizes.get(top) ?? [0, 0];
    sizes.set(top, [s[0] + 1, s[1] + fs.statSync(to).size]);
  }
  for (const [k, [n, b]] of [...sizes].sort((a, b) => b[1][1] - a[1][1])) console.log(`  ${k.padEnd(14)} ${String(n).padStart(5)} files ${(b / 1e6).toFixed(1).padStart(7)} MB`);
}
fs.writeFileSync(path.join(OUT, 'files/kit.json'), JSON.stringify(kit, null, 1));
const filled = { COMMIT: Object.entries(kit.from).map(([k, v]) => `${k.padEnd(7)} ${v}`).join('\n  '), ROWS: rows.map((r) => `  - ${r.label}${r.note ? `: ${r.note}` : ''}`).join('\n'), N: rows.length };
for (const f of ['README.txt', 'MORE.txt']) fs.writeFileSync(path.join(OUT, f), fs.readFileSync(path.join(OUT, f), 'utf8').replace(/\{([A-Z]+)\}/g, (all, k) => filled[k] ?? die(`${f}: ${all}?`)));
if (args.zip) {
  const zip = path.resolve(args.zip);
  fs.rmSync(zip, { force: true });
  execFileSync('zip', ['-r', '-X', '-9', '-q', zip, NAME], { cwd: path.dirname(OUT), stdio: 'inherit' });
  console.log(`${zip}: ${(fs.statSync(zip).size / 1e6).toFixed(1)} MB, sha256 ${execFileSync('sha256sum', [zip]).toString().slice(0, 16)}`);
}
console.log(OUT);
