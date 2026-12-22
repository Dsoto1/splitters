#!/usr/bin/env node
/**
 * Packs the B1 evening kit from two full builds: what a two-seat match on one map asks for, split into today/, b1/ (the
 * files that differ) and common/ (the ones both share), with start.mjs, drill.js, README.txt and the zip. Kept outside
 * the kit.
 *
 *   node pack.mjs --today <dist> --b1 <dist> --trace trace.json[,more.json] --map iron_compound --looks core.dale,core.x \
 *     [--also core.x,core.y] [--spot 74,0,-30,61.5,0,-21] [--drill drill.js] [--bots 1] [--out kit] [--zip b1-evening.zip]
 *
 * `--trace`: the requests of real matches on that map with those characters (trace.mjs). `--looks`: Player 1's
 * character, then Player 2's (the game gives Player 2 core.dale; its address has none for them, so another one goes in
 * as &look2= for the drill to pass on). `--also`: characters packed besides (without &look= a person's browser rolls
 * Player 1 one of the four starters). `--spot`: where the shooter stands and where the target starts, kept in kit.json.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REVISIONS = { today: '3dcd041de75873126aa267b4d29577fa6709f719', b1: 'b29237fb81eadd9e32e1bd57ddf7d48e794db78a' };
const NAME = 'tile-trigger-b1-evening';

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const need = (k) => args[k] ?? die(`--${k} is needed`);
function die(why) {
  console.error(why);
  process.exit(1);
}
const list = (v) => (v ?? '').split(',').filter(Boolean);
const DIST = { today: path.resolve(need('today')), b1: path.resolve(need('b1')) };
const MAP = need('map');
const LOOKS = list(need('looks'));
const ALSO = list(args.also);
const OUT = path.resolve(args.out ?? path.join(HERE, 'kit'));
const ZIP = path.resolve(args.zip ?? path.join(HERE, 'b1-evening.zip'));
const DRILL = path.resolve(args.drill ?? path.join(HERE, 'drill.js'));
if (OUT === path.parse(OUT).root || OUT === HERE) die(`won't write a kit over ${OUT}`);

const traces = list(need('trace')).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
for (const t of traces) {
  if (t.map !== MAP) die(`the trace is of ${t.map}, not ${MAP}: run trace.mjs on ${MAP}`);
  if (t.unfinished || (t.draft && !args.draft)) die('a trace did not finish: run it again');
  if (t.netlog.elsewhere.length) die(`the traced pages asked for something outside this machine: ${t.netlog.elsewhere.slice(0, 3).join(' ')}`);
}
/** Asked for in the traced matches but in neither full build: start.mjs answers 404 and keeps them out of missing.log. */
const absent = [...new Set(traces.flatMap((t) => t.missing.map((line) => line.split(' ').slice(2).join(' '))))].sort();
const traced = new Set(traces.flatMap((t) => t.looks));
for (const l of LOOKS) if (!traced.has(l)) die(`no trace with ${l}: run trace.mjs with --looks ${LOOKS.join(',')}`);

// ---------------------------------------------------------------- what the matches asked for

const lacking = new Set(absent.map((p) => decodeURIComponent(p).slice(1)));
for (const f of lacking) for (const b of ['today', 'b1']) if (fs.existsSync(path.join(DIST[b], f))) die(`the trace says ${f} is missing, but ${b} has it`);
/** The files the traced matches asked for, by build: the pages' own requests and the browser's network log (the workers' too). */
const asked = { today: new Set(), b1: new Set() };
const ask = (b, pathname) => {
  const p = decodeURIComponent(pathname).slice(1);
  if (p && p !== 'drill.js' && !lacking.has(p)) asked[b].add(p);
};
for (const t of traces) {
  for (const r of [...t.runs, ...t.solo]) {
    // (The page's own address comes first; the drill's result goes to the start page's.)
    const urls = Object.keys(r.requests).filter((url) => /^https?:/.test(url)).map((url) => new URL(url));
    for (const u of urls) if (u.origin === urls[0].origin) ask(r.build, u.pathname);
  }
  for (const b of ['today', 'b1']) for (const p of t.netlog[b]) ask(b, p);
}
const all = new Set([...asked.today, ...asked.b1]);

/** Folders cut down to what was asked for; every other folder goes in whole (Safari or a graphics card may ask for files headless Chrome didn't). */
const CUT = {
  /** A character asked for with all its files (body, first-person arms). */
  characters: (f) => all.has(f) || family(f),
  /** A gun asked for with its sharper copies for every graphics level; the sights and grips, pickups, projectiles, turrets and the plain weapons whole. */
  models: (f) => /^models\/(guns\/att_|(pickups|projectiles|turrets|weapons)\/)/.test(f) || all.has(f) || family(f),
  props: (f) => all.has(f),
  kit: (f) => all.has(f) || /\.webp$/.test(f),
  music: (f) => all.has(f),
};
/** `x_fparms.glb`, `x.high.glb`, `x.medium.glb` or `x_plain.glb` next to an `x.glb` that was asked for (either way round). */
const stem = (f) => f.replace(/\.glb$/, '').replace(/(\.high|\.medium|_fparms|_plain)$/, '');
const stems = new Set([...all].filter((f) => /^(characters|models)\/.*\.glb$/.test(f)).map(stem));
if (ALSO.length) {
  // (The build's own list says which file a character is.)
  const wears = execFileSync('git', ['-C', process.env.REPO ?? '/home/user/wt-sceneret', 'show', `${REVISIONS.today}:packages/shared/src/content/characters.generated.ts`], { maxBuffer: 1 << 28 }).toString();
  for (const look of ALSO) {
    const file = new RegExp(`w\\('${look.replace('.', '\\.')}',.*?'(meshy_\\w+)'`).exec(wears)?.[1];
    if (!file || !fs.existsSync(path.join(DIST.today, `characters/${file}.glb`))) die(`no file for the character ${look}`);
    stems.add(`characters/${file}`);
  }
}
function family(f) {
  return f.endsWith('.glb') && stems.has(stem(f));
}
/** Other maps' own code chunks (each map is one): never asked for, as the kit plays one map. */
const mapIds = new Set(fs.readdirSync(path.join(process.env.REPO ?? '/home/user/wt-sceneret', 'maps')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)));
const otherMap = (f) => {
  const id = /^assets\/(.+)-[\w-]{8}\.js$/.exec(f)?.[1];
  return !!id && mapIds.has(id) && !all.has(f);
};

function filesOf(dist) {
  const out = [];
  const walk = (dir, rel) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(p, r);
      else if (e.isFile()) out.push(r);
    }
  };
  walk(dist, '');
  return out;
}
const wanted = (f) => {
  const cut = CUT[f.split('/')[0]];
  return cut ? cut(f) : !otherMap(f);
};
const files = { today: filesOf(DIST.today), b1: filesOf(DIST.b1) };
for (const b of ['today', 'b1']) {
  const have = new Set(files[b]);
  const gone = [...asked[b]].filter((f) => !have.has(f));
  if (gone.length) die(`${b} asked for files its build doesn't have: ${gone.slice(0, 5).join(', ')}`);
}

// ---------------------------------------------------------------- the kit

const hash = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const sizes = { 'today/': 0, 'b1/': 0, 'common/': 0 };
const counts = { 'today/': 0, 'b1/': 0, 'common/': 0 };
const folders = new Map();
const put = (b, f, into) => {
  const from = path.join(DIST[b], f);
  const to = path.join(OUT, into, f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  const s = fs.statSync(from);
  fs.utimesSync(to, s.atime, s.mtime);
  if (hash(to) !== hash(from)) die(`${f} was not copied whole`);
  sizes[`${into}/`] += s.size;
  counts[`${into}/`]++;
  const top = `${into}/${f.includes('/') ? f.split('/')[0] : '(top)'}`;
  folders.set(top, (folders.get(top) ?? 0) + s.size);
};
const inB1 = new Set(files.b1);
const shared = new Set();
for (const f of files.today.filter(wanted)) {
  if (inB1.has(f) && hash(path.join(DIST.today, f)) === hash(path.join(DIST.b1, f))) {
    shared.add(f);
    put('today', f, 'common');
  } else put('today', f, 'today');
}
for (const f of files.b1.filter(wanted)) if (!shared.has(f)) put('b1', f, 'b1');

const shotsARound = /get\('rounds'\)\) \|\| (\d+)/.exec(fs.readFileSync(DRILL, 'utf8'))?.[1] ?? die(`can't tell from ${DRILL} how many shots a round has, which the page and README.txt say`);
const match = [`offline=${MAP}`, 'gamemode=core.deathmatch', 'seats=2', `bots=${args.bots ?? '1'}`, 'drill=1', `look=${LOOKS[0]}`, ...(LOOKS[1] && LOOKS[1] !== 'core.dale' ? [`look2=${LOOKS[1]}`] : []), 'music=0', 'vote=0'].join('&');
fs.writeFileSync(path.join(OUT, 'kit.json'), `${JSON.stringify({ today: REVISIONS.today, b1: REVISIONS.b1, map: MAP, looks: LOOKS, ...(args.spot ? { spot: args.spot } : {}), shots: Number(shotsARound), ...(absent.length ? { absent } : {}), match }, null, 2)}\n`);
fs.copyFileSync(path.join(HERE, 'src/start.mjs'), path.join(OUT, 'start.mjs'));
fs.copyFileSync(DRILL, path.join(OUT, 'drill.js'));
const readme = fs.readFileSync(path.join(HERE, 'src/README.txt'), 'utf8').replaceAll('{TODAY}', REVISIONS.today).replaceAll('{B1}', REVISIONS.b1).replaceAll('{SHOTS}', shotsARound);
if (/\{[A-Z0-9]+\}/.test(readme)) die('README.txt has a placeholder left');
fs.writeFileSync(path.join(OUT, 'README.txt'), readme);

// ---------------------------------------------------------------- the zip

/** Nothing else goes to the owner: no results.json (somebody else's shots) and no missing.log above all. */
const BELONGS = ['README.txt', 'b1', 'common', 'drill.js', 'kit.json', 'start.mjs', 'today'];
const strange = (names) => names.filter((n) => !BELONGS.includes(n));
const inFolder = strange(fs.readdirSync(OUT));
if (inFolder.length) die(`${OUT} holds ${inFolder.join(', ')}, which must not go into the zip: nothing was packed`);
fs.mkdirSync(path.join(HERE, 'tmp'), { recursive: true });
const stage = fs.mkdtempSync(path.join(HERE, 'tmp', 'zip-'));
fs.symlinkSync(OUT, path.join(stage, NAME));
fs.rmSync(ZIP, { force: true });
execFileSync('zip', ['-r', '-X', '-9', '-q', ZIP, NAME], { cwd: stage, stdio: 'inherit' });
fs.rmSync(stage, { recursive: true });
const zipped = execFileSync('unzip', ['-Z1', ZIP], { maxBuffer: 1 << 26 }).toString().split('\n').filter(Boolean).map((f) => f.slice(NAME.length + 1).split('/')[0]).filter(Boolean);
const inZip = strange([...new Set(zipped)]);
if (inZip.length || [...new Set(zipped)].length !== BELONGS.length) {
  fs.rmSync(ZIP);
  die(`the zip held ${inZip.join(', ') || 'too little'}: it was deleted`);
}

const mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
const unpacked = filesOf(OUT).reduce((s, f) => s + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`asked for in the traced matches: today ${asked.today.size} files, b1 ${asked.b1.size}`);
for (const [k, v] of [...folders].sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(24)} ${mb(v)}`);
for (const k of Object.keys(sizes)) console.log(`${k.padEnd(8)} ${String(counts[k]).padStart(5)} files  ${mb(sizes[k])}`);
console.log(`kit      ${mb(unpacked)} in ${OUT}`);
console.log(`zip      ${mb(fs.statSync(ZIP).size)} ${ZIP}`);
console.log(`sha256   ${hash(ZIP)}`);
console.log(`drill    ${DRILL} (${hash(DRILL).slice(0, 12)})`);
console.log(`match    ${match}`);
if (absent.length) console.log(`absent   ${absent.join(' ')} (asked for, but in neither full build)`);
