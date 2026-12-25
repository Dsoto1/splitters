#!/usr/bin/env node
/**
 * Puts the phone test's private page together: a folder of files that a page service can hold (no model files as such, few files, none
 * over 32 MB), from one build of the game and the copies of the map.
 *
 *   VITE_TEST_HOOKS=1 vite build --config vite.phone.ts --outDir <dist>        in a checkout's packages/client, with this folder's vite.phone.ts there
 *   node make.mjs --dist <dist> --commit <sha> --rows <rows.json> --out <site>                       to see what the game asks for: serve
 *                                              the folder with `python3 -m http.server`, play it once, keep the server's log
 *   node make.mjs … --asked <log or asked.json>[,more]                                                the page itself
 *
 * A part of the test is a folder of its own (--part, "map" unless said otherwise; --title, what its page is called). --out may hold other
 * parts already: this one joins them, and the page offers each.
 *
 * rows.json as for pack.mjs: [{ "id", "label", "map": <map.json>, "query"?: "perfoff=…" }], in the order they are played; the first one is
 * what the others are compared with. --places <n>: only the first n places, --rounds 1: each copy only once, for a try.
 * --map <id>, --places-file <json>: another map, other places than the kit's. --note <text>: a line under the start page's list; --intro <text>:
 * its first sentence; --about <text>: what it draws, a few words for the list of a page that plays several parts after one tap; --about-desk <text>: the same on a computer, where that is more; --elsewhere <text>: what the page says at a phone's end about the computer's half; --load <seconds>:
 * about what a version takes to load on a phone. --on phone or --on desk: this part is for a phone or for a computer only, the other never sees it. --share <part>: files which that part's packs (in --out) hold already are not packed again.
 *
 * A part with scenes of its own (the flashlight): --scene <script> runs in the game's page before measure.js and gives it window.SCENE =
 * { before(), stage(word), tell?() }; what `tell` gives is kept with each place. A row may then say "stage" (the word), "others": true (the other players stay in the picture), "own": true
 * (the players' own cameras, one place), "on": ["desk"] (not on a phone) and "against": the row it is compared with. --level high: what a
 * computer draws at. A row without "map" plays --map-file.
 * --alike 1: the copies are almost alike (two versions of a map): a value far under what its place usually takes is the phone's doing (table.mjs). Never where a
 * copy may well be a good deal quicker: its own success would be thrown out.
 * Two builds of the game in one part: --also <folder>=<dist>; a row says "game": "<folder>". Models and pictures are packed once, from --dist.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.join(HERE, '../kit/files');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const die = (why) => { console.error(why); process.exit(1); };
for (const k of ['dist', 'commit', 'rows', 'out']) if (!args[k]) die(`--${k} is needed`);
const REPO = path.resolve(args.repo ?? path.join(HERE, '../../../../..'));
const DIST = path.resolve(args.dist);
const SITE = path.resolve(args.out);
const PART = args.part ?? 'map';
const OUT = path.join(SITE, PART);
const MAP = args.map ?? 'st_johns';
if (fs.existsSync(OUT)) die(`${OUT} is there already: name a new folder`);
fs.mkdirSync(path.join(OUT, 'game/assets'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'maps'));
const viteNeeds = createRequire(fs.realpathSync(path.join(REPO, 'packages/client/node_modules/vite/package.json')));
const esbuild = viteNeeds('esbuild');

// ---------------------------------------------------------------- the game's scripts: one for the page, one for the match worker

const stem = (f) => /^(.+)-[\w-]{8}\.\w+$/.exec(f)?.[1];
const maps = new Set(fs.readdirSync(path.join(REPO, 'maps'), { recursive: true }).filter((f) => f.endsWith('.json')).map((f) => path.basename(f, '.json')));
// (The menu's backdrop is made from this one, also when a match is all that is wanted.)
maps.delete('sandgate');
/** Parts of the game no match asks for: they stay out, and an ask for one would fail and be noted. */
const OUTSIDE = new Set(['editorApp', 'mapTestWorker', 'mapTestWorkerCore', 'assetViewer', 'characterManager', 'weaponManager', 'webgpuEngine']);
const parts = {
  name: 'parts',
  setup(b) {
    b.onResolve({ filter: /^\.\/[^/]+\.js$/ }, (a) => {
      const s = stem(path.basename(a.path));
      if (s === MAP) return { path: 'copy', namespace: 'copy' };
      return maps.has(s) || OUTSIDE.has(s) ? { path: a.path, external: true } : undefined;
    });
    // Every map is a chunk of its own: this one comes from the page around the game, which has the copy that is being measured.
    b.onLoad({ filter: /.*/, namespace: 'copy' }, () => ({ contents: 'globalThis.__phoneCopy = PHONE.copy; const m = JSON.parse(PHONE.map); export { m as default };', loader: 'js' }));
  },
};
/** A build's scripts, styles and page under `game`, the name the rows know it by. */
async function scripts(DIST, game) {
const assets = fs.readdirSync(path.join(DIST, 'assets'));
const chunk = assets.filter((f) => stem(f) === MAP && f.endsWith('.js'));
if (chunk.length !== 1) die(`${chunk.length} chunks of ${MAP} in ${DIST}`);
fs.mkdirSync(path.join(OUT, game, 'assets'), { recursive: true });
/** The finished chunks put together. What is loaded on demand still runs only when it is asked for. */
const bundle = (from, to) => esbuild.build({ entryPoints: [path.join(DIST, 'assets', from)], outfile: path.join(OUT, game, 'assets', to), bundle: true, format: 'esm', target: 'es2022', minify: true, legalComments: 'none', logLevel: 'error', plugins: [parts] });
let html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const entry = /<script type="module" crossorigin src="\.\/assets\/(index-[\w-]{8}\.js)"><\/script>/.exec(html);
if (!entry) die('no module script in the build\'s index.html (made with vite.phone.ts?)');
await bundle(entry[1], 'game.js');
for (const f of assets.filter((f) => f.endsWith('.js') && stem(f) === 'simWorker')) await bundle(f, f);
for (const f of assets.filter((f) => f.endsWith('.css'))) fs.copyFileSync(path.join(DIST, 'assets', f), path.join(OUT, game, 'assets', f));
// (A second build often has the same match worker and style sheet, byte for byte: it uses the first one's. That is 10 MB of the 256.)
if (game !== 'game') for (const f of fs.readdirSync(path.join(OUT, game, 'assets')).filter((f) => f !== 'game.js' && fs.existsSync(path.join(OUT, 'game/assets', f)))) {
  const own = path.join(OUT, game, 'assets', f);
  if (!fs.readFileSync(own).equals(fs.readFileSync(path.join(OUT, 'game/assets', f)))) continue;
  const js = path.join(OUT, game, 'assets/game.js');
  const code = fs.readFileSync(js, 'utf8');
  const asks = f.endsWith('.css') ? html.split(`./assets/${f}`).length - 1 : code.split(`"${f}",import.meta.url`).length - 1;
  if (asks !== 1) die(`${game}: ${f} is asked for ${asks} times, not once`);
  if (f.endsWith('.css')) html = html.replace(`./assets/${f}`, `../game/assets/${f}`);
  else fs.writeFileSync(js, code.replace(`"${f}",import.meta.url`, `"../../game/assets/${f}",import.meta.url`));
  fs.unlinkSync(own);
}
html = html.replace(entry[0], '<script type="module" src="./assets/game.js"></script>').replace(/<link rel="(manifest|icon|apple-touch-icon|modulepreload)"[^>]*>\s*/g, '').replace(/<script src="\.\/auth-config\.js"><\/script>/, '');
let at = -1;
for (const m of html.matchAll(/<!--[\s\S]*?-->|<script\b/gi)) if (!m[0].startsWith('<!--')) { at = m.index; break; }
fs.writeFileSync(path.join(OUT, game, 'play.html'), `${html.slice(0, at)}<script src="../../files.js"></script>\n${args.scene ? '<script src="../scene.js"></script>\n' : ''}<script src="../measure.js"></script>\n${html.slice(at)}`);
fs.mkdirSync(path.join(OUT, game, 'ktx2'));
for (const f of fs.readdirSync(path.join(DIST, 'ktx2')).filter((f) => /\.(js|wasm)$/.test(f))) fs.copyFileSync(path.join(DIST, 'ktx2', f), path.join(OUT, game, 'ktx2', f));
}
const BUILDS = [['game', DIST], ...(args.also ? args.also.split(',').map((x) => x.split('=')).map(([game, dist]) => [game, path.resolve(dist)]) : [])];
for (const [game, dist] of BUILDS) await scripts(dist, game);

// ---------------------------------------------------------------- the page and the copies

for (const f of ['index.html', 'run.js', 'files.js']) fs.copyFileSync(path.join(HERE, f), path.join(SITE, f));
for (const f of ['awake.mp4', 'awake.webm']) fs.copyFileSync(path.join(KIT, f), path.join(SITE, f));
fs.copyFileSync(path.join(KIT, 'table.mjs'), path.join(SITE, 'table.js'));
fs.copyFileSync(path.join(KIT, 'measure.js'), path.join(OUT, 'measure.js'));
const rows = JSON.parse(fs.readFileSync(args.rows, 'utf8'));
for (const r of rows) {
  if (r.game && !BUILDS.some(([g]) => g === r.game)) die(`the row ${r.id} wants the build ${r.game}: name it with --also`);
  if (!r.map && !args['map-file']) die(`the row ${r.id} has no map, and there is no --map-file`);
  fs.writeFileSync(path.join(OUT, `maps/${r.id}.json`), JSON.stringify(JSON.parse(fs.readFileSync(r.map ? path.resolve(path.dirname(args.rows), r.map) : args['map-file'], 'utf8'))));
}
if (args.scene) fs.copyFileSync(args.scene, path.join(OUT, 'scene.js'));
const rounds = Number(args.rounds ?? 2);
const places = JSON.parse(fs.readFileSync(args['places-file'] ?? path.join(HERE, '../places.json'), 'utf8')).slice(0, Number(args.places ?? 1000));

// ---------------------------------------------------------------- models, pictures: packs

const packs = [];
if (!args.asked) {
  for (const [game, dist] of BUILDS) for (const e of fs.readdirSync(dist)) if (!['assets', 'ktx2', 'index.html'].includes(e)) fs.symlinkSync(path.join(dist, e), path.join(OUT, game, e));
} else {
  const all = new Set();
  for (const f of args.asked.split(',')) {
    const text = fs.readFileSync(f, 'utf8');
    const asked = text.startsWith('{') ? JSON.parse(text).asked : [...text.matchAll(/"GET \/\w+\/game\w*(\/[^ ?"]+)[^"]*" (?:200|304)/g)].map((m) => m[1]);
    for (const a of asked) all.add(decodeURIComponent(a).slice(1));
  }
  const wanted = [...all].filter((f) => f.includes('/') && !/^(assets|ktx2|icons|play)\//.test(f)).sort();
  const gone = wanted.filter((f) => !fs.existsSync(path.join(DIST, f)));
  if (gone.length) console.log(`asked for before, not in this build: ${gone.join(' ')}`);
  // Another part's packs that hold some of these files as they are: named here, fetched by the page only once.
  const held = new Map();
  if (args.share) for (const p of JSON.parse(fs.readFileSync(path.join(SITE, args.share, 'kit.json'), 'utf8')).packs.filter((p) => !p.shelf)) {
    const same = JSON.parse(fs.readFileSync(path.join(SITE, args.share, p.file), 'utf8')).filter(([f, text]) => all.has(f) && fs.existsSync(path.join(DIST, f)) && fs.readFileSync(path.join(DIST, f), 'base64') === text);
    if (!same.length) continue;
    for (const [f] of same) held.set(f, p);
    packs.push({ ...p, file: `../${args.share}/${p.file}`, shelf: `${args.share}/${p.id}` });
  }
  if (args.share) console.log(`${held.size} of ${wanted.length} files are in ${packs.length} packs of ${args.share}`);
  let own = 0;
  let pack = null;
  const close = () => {
    if (!pack) return;
    const text = `[\n${pack.lines.join(',\n')}\n]\n`;
    const file = `pack-${++own}.json`;
    fs.writeFileSync(path.join(OUT, file), text);
    packs.push({ id: createHash('sha256').update(text).digest('hex').slice(0, 16), file, files: pack.lines.length, bytes: pack.bytes });
    pack = null;
  };
  for (const f of wanted.filter((f) => !gone.includes(f) && !held.has(f))) {
    const b = fs.readFileSync(path.join(DIST, f));
    // (Small enough that a phone never holds much of one twice while it unpacks it.)
    if (pack && pack.bytes + b.length > 11e6) close();
    pack ??= { lines: [], bytes: 0 };
    pack.lines.push(JSON.stringify([f, b.toString('base64')]));
    pack.bytes += b.length;
  }
  close();
}

const sizes = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => ({ name: path.relative(SITE, path.join(e.parentPath, e.name)), size: fs.statSync(path.join(e.parentPath, e.name)).size }));
const sum = (list) => list.reduce((n, f) => n + f.size, 0);
const kit = {
  made: new Date().toISOString(), commit: args.commit, map: MAP, rounds, ...(args.intro ? { intro: args.intro } : {}), ...(args.about ? { about: args.about } : {}), ...(args['about-desk'] ? { aboutDesk: args['about-desk'] } : {}), ...(args.load ? { load: Number(args.load) } : {}), ...(args.note ? { note: args.note } : {}), ...(args.on ? { on: args.on } : {}), ...(args.alike ? { alike: true } : {}), ...(args.level ? { level: args.level } : {}), places, rows: rows.map(({ map, ...r }) => ({ ...r, file: `maps/${r.id}.json` })), packs,
  // (What the part has to load besides its packs: scripts, maps.)
  scripts: sum(sizes(OUT)) - packs.filter((p) => !p.shelf).reduce((n, p) => n + fs.statSync(path.join(OUT, p.file)).size, 0),
};
fs.writeFileSync(path.join(OUT, 'kit.json'), JSON.stringify(kit, null, 1));
const list = path.join(SITE, 'parts.json');
const parted = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')) : [];
fs.writeFileSync(list, JSON.stringify([...parted, { id: PART, title: args.title ?? 'Phone test', made: kit.made, ...(args.on ? { on: args.on } : {}), ...(args.elsewhere ? { elsewhere: args.elsewhere } : {}) }], null, 1));
const all = sizes(SITE);
for (const f of all.length > 512 ? [] : all) console.log(`${f.name.padEnd(40)} ${(f.size / 1e6).toFixed(2).padStart(7)} MB`);
console.log(`${all.length} files (at most 512), ${(sum(all) / 1e6).toFixed(1)} MB; the largest ${(Math.max(...all.map((f) => f.size)) / 2 ** 20).toFixed(1)} MiB (at most 32), all ${(sum(all) / 2 ** 20).toFixed(0)} MiB (at most 256)`);
