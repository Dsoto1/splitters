#!/usr/bin/env node
/**
 * Tile Trigger, the B1 evening: two builds of the game side by side on this computer.
 *
 *   node start.mjs                               start page 5200, today's build 5201, B1 5202
 *   node start.mjs --port 5300                   the same on 5300, 5301 and 5302
 *   node start.mjs --today <dist> --b1 <dist>    two builds you made yourself (README.txt says how)
 *
 * Node 18 or newer, nothing to install. It listens on 127.0.0.1 only, so no other computer can reach it, and the
 * pages may ask nothing of any other address (the Content-Security-Policy below). Ctrl+C stops everything.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOST = '127.0.0.1';

/** One clear sentence, and stop. */
function fail(sentence) {
  console.error(sentence);
  process.exit(1);
}

if (Number(process.versions.node.split('.')[0]) < 18) fail(`This needs Node 18 or newer, and this is Node ${process.versions.node}: get a newer one from nodejs.org.`);

// ---------------------------------------------------------------- options

function readOptions(argv) {
  const out = { port: 5200, today: null, b1: null };
  for (let i = 0; i < argv.length; i++) {
    const at = argv[i].indexOf('=');
    const flag = at < 0 ? argv[i] : argv[i].slice(0, at);
    if (flag === '--help' || flag === '-h') {
      console.log('node start.mjs [--port 5200] [--today <dist> --b1 <dist>]\nREADME.txt says what each does.');
      process.exit(0);
    }
    if (flag !== '--port' && flag !== '--today' && flag !== '--b1') fail(`There is no option ${flag}: node start.mjs takes --port, and --today with --b1.`);
    const value = at < 0 ? argv[++i] : argv[i].slice(at + 1);
    if (!value) fail(`${flag} needs a value, for example ${flag === '--port' ? '--port 5300' : `${flag} packages/client/dist`}.`);
    if (flag === '--port') {
      out.port = Number(value);
      if (!Number.isInteger(out.port) || out.port < 1024 || out.port > 65533) fail(`--port takes a number from 1024 to 65533 (it uses that port and the next two), not ${value}.`);
    } else out[flag.slice(2)] = path.resolve(value);
  }
  if (!out.today !== !out.b1) fail('Give both --today and --b1, or neither: the two builds are compared with each other.');
  return out;
}
const options = readOptions(process.argv.slice(2));

/** What the kit was packed for: the two revisions and the match both builds start. */
let kit;
try {
  kit = JSON.parse(fs.readFileSync(path.join(HERE, 'kit.json'), 'utf8'));
} catch {
  fail(`kit.json is missing or can't be read in ${HERE}: unpack the zip again.`);
}

const address = (i) => `http://${HOST}:${options.port + i}`;
const HOME = address(0);
const build = (name, label, i) => ({
  name,
  label,
  revision: kit[name],
  sha: kit[name].slice(0, 10),
  origin: address(i),
  dirs: options[name] ? [options[name]] : [path.join(HERE, name), path.join(HERE, 'common')],
});
const BUILDS = [build('today', 'Today', 1), build('b1', 'B1', 2)];

/** A build writes its own revision into its code (the v= on every file it asks for): which of the two is in `dir`? */
function buildIn(dir) {
  let files;
  try {
    files = fs.readdirSync(path.join(dir, 'assets')).filter((f) => f.endsWith('.js'));
  } catch {
    return undefined;
  }
  const known = BUILDS.map((b) => ({ b, stamp: new RegExp(`["'\`]${b.revision.slice(0, 7)}[0-9a-f]{0,33}["'\`]`) }));
  for (const f of files) {
    const code = fs.readFileSync(path.join(dir, 'assets', f), 'latin1');
    const hit = known.find((k) => k.stamp.test(code));
    if (hit) return hit.b;
  }
  return null;
}
for (const b of BUILDS) {
  const found = buildIn(b.dirs[0]);
  if (found === undefined) fail(`There is no build of the game in ${b.dirs[0]}${options[b.name] ? '' : ': unpack the zip again'}.`);
  if (found !== b) fail(`${b.dirs[0]} should hold revision ${b.sha} (${b.label}) but holds ${found ? `${found.sha} (${found.label})` : 'another one'}, so the comparison would be wrong and nothing was started.`);
}

// ---------------------------------------------------------------- results

const RESULTS = path.join(HERE, 'results.json');
const COUNTS = ['fired', 'hit', 'onBody', 'onBodyHit', 'afterCover', 'pairedToday', 'pairedB1', 'pairedAfterCoverToday', 'pairedAfterCoverB1'];
let runs = [];
if (fs.existsSync(RESULTS)) {
  try {
    runs = JSON.parse(fs.readFileSync(RESULTS, 'utf8')).runs;
    if (!Array.isArray(runs)) throw new Error('no runs in it');
  } catch {
    fail(`results.json can't be read: move it out of ${HERE} (or delete it) and start again.`);
  }
}
function saveRuns(next) {
  // Written whole beside it, then put in its place: a stop halfway never leaves half a file.
  fs.writeFileSync(`${RESULTS}.new`, `${JSON.stringify({ runs: next }, null, 1)}\n`);
  fs.renameSync(`${RESULTS}.new`, RESULTS);
  runs = next;
}

/** What is wrong with a result, in one sentence for whoever writes the drill, or null. */
function wrongWith(r, b) {
  if (typeof r !== 'object' || r === null || Array.isArray(r)) return 'a result is one JSON object';
  if (r.build !== b.name) return `build must be "${b.name}" from ${b.origin}`;
  if (typeof r.sha !== 'string' || r.sha.length < 7 || !b.revision.startsWith(r.sha)) return `sha must be ${b.sha}`;
  if (r.shooter !== 1 && r.shooter !== 2) return 'shooter must be 1 or 2';
  if (r.fps !== 30 && r.fps !== 60) return 'fps must be 30 or 60';
  if (typeof r.fpsMeasured !== 'number' || !(r.fpsMeasured > 0 && r.fpsMeasured < 1000)) return 'fpsMeasured must be a number above 0';
  for (const k of COUNTS) if (!Number.isInteger(r[k]) || r[k] < 0) return `${k} must be a whole number, 0 or more`;
  if (r.hit > r.fired) return 'hit is more than fired';
  if (r.onBody > r.fired) return 'onBody is more than fired';
  if (r.onBodyHit > r.onBody) return 'onBodyHit is more than onBody';
  return null;
}

/** The eight cells, each with all its runs added up. */
function cells() {
  const out = [];
  for (const fps of [30, 60])
    for (const shooter of [1, 2])
      for (const b of BUILDS) {
        const mine = runs.filter((r) => r.build === b.name && r.fps === fps && r.shooter === shooter);
        const cell = { build: b.name, label: b.label, fps, shooter, runs: mine.length };
        for (const k of COUNTS) cell[k] = mine.reduce((sum, r) => sum + r[k], 0);
        cell.fpsLow = mine.length ? Math.min(...mine.map((r) => r.fpsMeasured)) : null;
        cell.fpsHigh = mine.length ? Math.max(...mine.map((r) => r.fpsMeasured)) : null;
        out.push(cell);
      }
  return out;
}

// ---------------------------------------------------------------- answering

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2',
  '.wasm': 'application/wasm',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** The game's pages (and their workers) may load from and talk to these three addresses and nothing else. */
const THREE = [HOME, ...BUILDS.map((b) => b.origin)].join(' ');
const GAME_POLICY = `default-src ${THREE} blob: data: 'unsafe-inline' 'unsafe-eval'; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`;
const HOME_POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

function answer(res, code, type, body, more = {}) {
  res.writeHead(code, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', ...more });
  res.end(res.req.method === 'HEAD' ? undefined : body);
}
const say = (res, code, sentence, more) => answer(res, code, 'text/plain; charset=utf-8', `${sentence}\n`, more);
const sayJson = (res, code, value, more) => answer(res, code, TYPES['.json'], JSON.stringify(value), more);

/** The file a path names in a build: its own folder first, then what both share; null when neither has it. */
function fileOf(dirs, pathname) {
  let name;
  try {
    name = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const parts = name.split(/[\\/]+/).filter(Boolean);
  if (parts.includes('..') || name.includes('\0')) return null;
  for (const dir of dirs)
    for (const file of [path.join(dir, ...parts), path.join(dir, ...parts, 'index.html')]) {
      let stat;
      try {
        stat = fs.statSync(file);
      } catch {
        continue; // Not there, or no such path can be.
      }
      if (stat.isFile()) return { file, stat };
    }
  return null;
}

function sendFile(req, res, { file, stat }) {
  const tag = `"${stat.size.toString(36)}-${Math.floor(stat.mtimeMs).toString(36)}"`;
  // Asked for again each time, and sent again only when it changed.
  const head = { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: tag, 'Accept-Ranges': 'bytes', 'Content-Security-Policy': GAME_POLICY };
  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304, head);
    return void res.end();
  }
  let from = 0;
  let to = stat.size - 1;
  let code = 200;
  // Part of a file (browsers ask for sound that way).
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      from = Number(range[1]);
      if (range[2]) to = Math.min(to, Number(range[2]));
    } else from = Math.max(0, stat.size - Number(range[2]));
    if (from > to) {
      res.writeHead(416, { ...head, 'Content-Range': `bytes */${stat.size}` });
      return void res.end();
    }
    code = 206;
    head['Content-Range'] = `bytes ${from}-${to}/${stat.size}`;
  }
  res.writeHead(code, { ...head, 'Content-Length': to - from + 1 });
  if (req.method === 'HEAD' || to < from) return void res.end();
  fs.createReadStream(file, { start: from, end: to })
    .on('error', () => res.destroy())
    .pipe(res);
}

/** The build's own page with the same lines before its first script in both builds; only the name and revision differ. */
function gamePage(b) {
  const html = fs.readFileSync(fileOf(b.dirs, '/index.html').file, 'utf8');
  let at = -1;
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<script\b/gi)) {
    if (m[0].startsWith('<!--')) continue;
    at = m.index;
    break;
  }
  const lines = `<script>
      window.__trialBuild = ${JSON.stringify({ name: b.name, sha: b.sha, home: HOME })};
      (function () {
        var q = new URLSearchParams(location.search), fps = q.get('fps'), gfx = q.get('gfx');
        try {
          if (fps === '30' || fps === '60') localStorage.setItem('tiletrigger.frameCap', fps);
          if (gfx === 'low' || gfx === 'medium' || gfx === 'high') localStorage.setItem('tiletrigger.graphics', gfx);
        } catch (e) {}
      })();
    </script>
    <script src="/drill.js"></script>
    `;
  return html.slice(0, at) + lines + html.slice(at);
}

const missingLog = path.join(HERE, 'missing.log');
function notHere(b, pathname) {
  console.log(`  Not in this folder: ${b.label} asked for ${pathname}`);
  try {
    fs.appendFileSync(missingLog, `${new Date().toISOString()} ${b.name} ${pathname}\n`);
  } catch {
    // (The folder can't be written to: the line above has it.)
  }
}

function gameRequest(b, req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return say(res, 405, 'This address only gives files.');
  if (pathname === '/' || pathname === '/index.html') return answer(res, 200, TYPES['.html'], gamePage(b), { 'Content-Security-Policy': GAME_POLICY });
  const found = fileOf(pathname === '/drill.js' ? [HERE] : b.dirs, pathname);
  if (found) return sendFile(req, res, found);
  // (Chrome's developer tools ask for this one of any local page.)
  if (!pathname.startsWith('/.well-known/')) notHere(b, pathname);
  return say(res, 404, 'Not in this folder.');
}

function readBody(req, most = 65536) {
  return new Promise((ok, no) => {
    const parts = [];
    let size = 0;
    req.on('data', (d) => {
      size += d.length;
      if (size > most) {
        no(new Error('too long'));
        req.destroy();
      } else parts.push(d);
    });
    req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
    req.on('error', no);
  });
}

async function homeRequest(req, res, pathname) {
  const origin = req.headers.origin;
  if (pathname === '/result') {
    // Only the two builds' own pages may send one.
    const b = BUILDS.find((x) => x.origin === origin);
    if (!b) return say(res, 403, `Results are taken from ${BUILDS.map((x) => x.origin).join(' and ')} only.`);
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors);
      return void res.end();
    }
    if (req.method !== 'POST') return say(res, 405, 'Send results with POST.', cors);
    let r;
    try {
      r = JSON.parse(await readBody(req));
    } catch {
      return sayJson(res, 400, { error: 'that is not JSON' }, cors);
    }
    const wrong = wrongWith(r, b);
    if (wrong) {
      console.log(`  A result from ${b.label} was turned away: ${wrong}`);
      return sayJson(res, 400, { error: wrong }, cors);
    }
    try {
      saveRuns([...runs, { at: new Date().toISOString(), ...r }]);
    } catch (e) {
      console.log(`  results.json could not be written: ${e.message}`);
      return sayJson(res, 500, { error: 'results.json could not be written' }, cors);
    }
    const cell = cells().find((c) => c.build === b.name && c.fps === r.fps && c.shooter === r.shooter);
    console.log(`  Kept: ${b.label}, Player ${r.shooter} shooting, ${r.fps} frames a second: ${r.fired} shots (${cell.fired} in ${cell.runs} ${cell.runs === 1 ? 'run' : 'runs'} now)`);
    return sayJson(res, 200, { ok: true, cell }, cors);
  }
  if (pathname === '/clear') {
    if (req.method !== 'POST' || origin !== HOME) return say(res, 403, 'Only the start page clears the results.');
    try {
      saveRuns([]);
    } catch (e) {
      return sayJson(res, 500, { error: `results.json could not be written: ${e.message}` });
    }
    console.log('  Results cleared.');
    return sayJson(res, 200, { cells: cells() });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return say(res, 405, 'This address only gives the start page.');
  if (pathname === '/') return answer(res, 200, TYPES['.html'], homePage(), { 'Content-Security-Policy': HOME_POLICY });
  if (pathname === '/results') return sayJson(res, 200, { cells: cells() });
  if (pathname === '/favicon.ico') {
    res.writeHead(204);
    return void res.end();
  }
  return say(res, 404, 'Nothing here: the start page is at /.');
}

// ---------------------------------------------------------------- the start page

function homePage() {
  const facts = JSON.stringify({ match: kit.match, builds: BUILDS.map(({ name, label, origin }) => ({ name, label, origin })) }).replace(/</g, '\\u003c');
  const button = (b) => `<a class="go" id="go-${b.name}" href="${b.origin}/">${b.label}<small>revision ${b.sha}</small></a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tile Trigger: Today or B1</title>
<link rel="icon" href="data:,">
<style>
  :root { color-scheme: light dark; --ground: #f6f6f3; --card: #ffffff; --ink: #1c1d1f; --quiet: #55585e; --line: #cfd1cd; --go: #23456f; --go-ink: #ffffff; --pick: #e3eaf3; }
  @media (prefers-color-scheme: dark) { :root { --ground: #15171a; --card: #1e2125; --ink: #eceded; --quiet: #a9aeb5; --line: #3b4047; --go: #a9c7ec; --go-ink: #10161e; --pick: #2b3a4c; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--ground); color: var(--ink); font: 17px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif; }
  main { max-width: 1160px; margin: 0 auto; padding: 32px 24px 48px; }
  h1 { margin: 0 0 8px; font-size: 28px; line-height: 1.25; }
  h2 { margin: 40px 0 4px; font-size: 21px; }
  p { margin: 0 0 12px; max-width: 74ch; }
  .quiet { color: var(--quiet); font-size: 15px; }
  .choices { display: flex; flex-wrap: wrap; gap: 16px 32px; margin: 24px 0; }
  fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
  legend { padding: 0; margin-bottom: 6px; font-weight: 600; }
  .set { display: flex; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; background: var(--card); }
  .set label { position: relative; padding: 10px 18px; cursor: pointer; border-left: 1px solid var(--line); }
  .set label:first-child { border-left: 0; }
  .set input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
  .set label:has(input:checked) { background: var(--pick); font-weight: 600; box-shadow: inset 0 -3px 0 var(--go); }
  .set label:has(input:focus-visible) { outline: 3px solid var(--go); outline-offset: -3px; }
  .start { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; max-width: 760px; }
  .go { display: block; padding: 22px 24px; border-radius: 10px; background: var(--go); color: var(--go-ink); text-align: center; text-decoration: none; font-size: 26px; font-weight: 700; line-height: 1.3; }
  .go small { display: block; font-size: 15px; font-weight: 400; }
  .go:hover { filter: brightness(1.08); }
  .go:focus-visible, button:focus-visible { outline: 3px solid var(--ink); outline-offset: 3px; }
  .table { overflow-x: auto; margin: 16px 0; border: 1px solid var(--line); border-radius: 10px; background: var(--card); }
  table { width: 100%; border-collapse: collapse; font-size: 15px; font-variant-numeric: tabular-nums; }
  th, td { padding: 8px 12px; text-align: right; vertical-align: bottom; }
  thead th { font-weight: 600; line-height: 1.3; }
  th.text, td.text { text-align: left; }
  th.over { text-align: center; border-bottom: 1px solid var(--line); }
  tbody { border-top: 1px solid var(--line); }
  tbody th { font-weight: 600; vertical-align: top; }
  tbody th.build { font-weight: 400; vertical-align: bottom; }
  .set2 { border-left: 1px solid var(--line); }
  td i { font-style: normal; color: var(--quiet); }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; margin: 0 0 20px; font-size: 15px; color: var(--quiet); }
  dt { color: var(--ink); }
  dd { margin: 0; }
  button { font: inherit; padding: 9px 18px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); color: var(--ink); cursor: pointer; }
  @media (max-width: 640px) { dl { grid-template-columns: 1fr; } dd { margin-bottom: 8px; } }
</style>
</head>
<body>
<main>
<h1>Tile Trigger: Today or B1</h1>
<p>Both buttons start the same match with two players on one screen, and they differ in one thing: Today judges a shot by where the target was one frame after the picture you aimed at, B1 by the picture itself. With B1 more shots at a running player may count, and a player reaching cover may be hit a moment longer.</p>

<div class="choices">
  <fieldset><legend>Who shoots</legend><div class="set">
    <label><input type="radio" name="shooter" value="1" checked>Player 1</label><label><input type="radio" name="shooter" value="2">Player 2</label>
  </div></fieldset>
  <fieldset><legend>Frames a second</legend><div class="set">
    <label><input type="radio" name="fps" value="30">30</label><label><input type="radio" name="fps" value="60" checked>60</label>
  </div></fieldset>
  <fieldset><legend>Graphics</legend><div class="set">
    <label><input type="radio" name="gfx" value="low">Low</label><label><input type="radio" name="gfx" value="medium" checked>Medium</label><label><input type="radio" name="gfx" value="high">High</label>
  </div></fieldset>
</div>
<div class="start">${BUILDS.map(button).join('')}</div>

<h2>Results so far</h2>
<p class="quiet">Filled in by the drill as you play; more runs of the same round are added up. These are counts, not a verdict: with few shots, two builds differ by chance alone.</p>
<div class="table"><table>
  <thead>
    <tr>
      <th class="text" rowspan="2" scope="col">Frames a second</th><th class="text" rowspan="2" scope="col">Who shoots</th><th class="text" rowspan="2" scope="col">Build</th>
      <th rowspan="2" scope="col">Shots</th><th rowspan="2" scope="col">Hits</th><th rowspan="2" scope="col">On the body,<br>counted</th><th rowspan="2" scope="col">Hits after<br>cover</th>
      <th class="over set2" colspan="2" scope="colgroup">Same shots: hits</th><th class="over set2" colspan="2" scope="colgroup">Same shots: after cover</th>
      <th class="set2" rowspan="2" scope="col">Measured<br>frames a second</th>
    </tr>
    <tr><th class="set2" scope="col">as Today</th><th scope="col">as B1</th><th class="set2" scope="col">as Today</th><th scope="col">as B1</th></tr>
  </thead>
</table></div>
<dl>
  <dt>On the body, counted</dt><dd>Shots that were on the target's body as the shooter's screen showed it, and how many of those the match counted.</dd>
  <dt>Hits after cover</dt><dd>Hits on a target that had already reached cover.</dd>
  <dt>Same shots</dt><dd>Every shot of the round judged twice, as Today would and as B1 would, whichever build was running.</dd>
</dl>
<p><button type="button" id="clear">Clear results</button> <span class="quiet" id="said" role="status"></span></p>
<p class="quiet">To stop: press Ctrl+C in the Terminal window this was started from.</p>
</main>
<script>
(function () {
  var FACTS = ${facts};
  var KEEP = 'trial.choices';
  var $ = function (id) { return document.getElementById(id); };
  var inputs = [].slice.call(document.querySelectorAll('.set input'));
  function choices() { var c = {}; inputs.forEach(function (i) { if (i.checked) c[i.name] = i.value; }); return c; }
  function links() {
    var c = choices();
    FACTS.builds.forEach(function (b) { $('go-' + b.name).href = b.origin + '/?' + FACTS.match + '&shooter=' + c.shooter + '&fps=' + c.fps + '&gfx=' + c.gfx; });
  }
  // The choices stay as they were when you come back from a round, or start the kit again.
  try {
    var kept = JSON.parse(localStorage.getItem(KEEP) || '{}');
    inputs.forEach(function (i) { if (kept[i.name] === i.value) i.checked = true; });
  } catch (e) {}
  inputs.forEach(function (i) { i.addEventListener('change', function () { try { localStorage.setItem(KEEP, JSON.stringify(choices())); } catch (e) {} links(); }); });
  links();

  function cellOf(tag, text, cls) { var e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; }
  function rate(c) {
    if (!c.runs) return '–';
    var a = c.fpsLow.toFixed(1), b = c.fpsHigh.toFixed(1);
    return a === b ? a : a + ' to ' + b;
  }
  function show(cells) {
    var table = document.querySelector('table');
    [].slice.call(table.tBodies).forEach(function (b) { b.remove(); });
    var body = null;
    cells.forEach(function (c, i) {
      if (i % 2 === 0) body = table.appendChild(document.createElement('tbody'));
      var row = body.insertRow();
      if (i % 2 === 0) {
        [String(c.fps), 'Player ' + c.shooter].forEach(function (t) { var h = cellOf('th', t, 'text'); h.scope = 'rowgroup'; h.rowSpan = 2; row.append(h); });
      }
      var name = cellOf('th', c.label, 'text build');
      name.scope = 'row';
      row.append(name);
      var none = !c.runs;
      var shots = cellOf('td', String(c.fired));
      if (!none) shots.append(cellOf('i', c.runs === 1 ? ' in 1 run' : ' in ' + c.runs + ' runs'));
      row.append(shots);
      row.append(cellOf('td', none ? '–' : String(c.hit)));
      row.append(cellOf('td', none ? '–' : c.onBodyHit + ' of ' + c.onBody));
      row.append(cellOf('td', none ? '–' : String(c.afterCover)));
      row.append(cellOf('td', none ? '–' : String(c.pairedToday), 'set2'), cellOf('td', none ? '–' : String(c.pairedB1)));
      row.append(cellOf('td', none ? '–' : String(c.pairedAfterCoverToday), 'set2'), cellOf('td', none ? '–' : String(c.pairedAfterCoverB1)));
      row.append(cellOf('td', rate(c), 'set2'));
    });
  }
  var last = '';
  function refresh() {
    return fetch('/results', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      var now = JSON.stringify(d.cells);
      if (now !== last) show(d.cells);
      last = now;
      if (stopped) { stopped = false; $('said').textContent = ''; }
    }).catch(function () { stopped = true; $('said').textContent = 'The kit has stopped: start it again in Terminal with node start.mjs.'; });
  }
  var stopped = false;
  refresh();
  setInterval(function () { if (!document.hidden) refresh(); }, 3000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
  addEventListener('pageshow', refresh);
  $('clear').addEventListener('click', function () {
    if (!confirm('Clear all results? This empties results.json and can\\'t be undone.')) return;
    fetch('/clear', { method: 'POST' }).then(function (r) { if (!r.ok) throw 0; return refresh(); }).then(function () { $('said').textContent = 'Results cleared.'; }).catch(function () { $('said').textContent = 'The results could not be cleared.'; });
  });
})();
</script>
</body>
</html>
`;
}

// ---------------------------------------------------------------- start and stop

const sockets = new Set();
const servers = [homeRequest, ...BUILDS.map((b) => (req, res, pathname) => gameRequest(b, req, res, pathname))].map((handle, i) => {
  const mine = `${HOST}:${options.port + i}`;
  const server = http.createServer((req, res) => {
    // Opened as localhost: on to the address the pages know each other by.
    if (req.headers.host !== mine) {
      res.writeHead(302, { Location: `http://${mine}${req.url.startsWith('/') ? req.url : '/'}` });
      return void res.end();
    }
    Promise.resolve()
      .then(() => handle(req, res, new URL(req.url, `http://${mine}`).pathname))
      .catch((e) => {
        console.log(`  Something went wrong with ${req.url}: ${e.message}`);
        if (!res.headersSent) say(res, 500, 'Something went wrong.');
        else res.destroy();
      });
  });
  server.on('connection', (s) => {
    sockets.add(s);
    s.on('close', () => sockets.delete(s));
  });
  return server;
});

const listen = (server, port) =>
  new Promise((ok, no) => {
    server.once('error', no);
    server.listen(port, HOST, () => ok());
  });

for (let i = 0; i < servers.length; i++) {
  const port = options.port + i;
  try {
    await listen(servers[i], port);
  } catch (e) {
    const other = options.port === 5300 ? 5400 : 5300;
    fail(
      e.code === 'EADDRINUSE'
        ? `Port ${port} is already in use (perhaps by this kit in another window), so nothing was started: stop what uses it, or use other ports with node start.mjs --port ${other}.`
        : `Port ${port} could not be opened (${e.code || e.message}), so nothing was started: try other ports with node start.mjs --port ${other}.`,
    );
  }
}

console.log(`Tile Trigger, the B1 evening

  Open this in your browser:   ${HOME}

${BUILDS.map((b) => `  ${b.label.padEnd(8)}${b.origin}   revision ${b.revision}`).join('\n')}

  Ctrl+C here stops all three.
`);

let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const s of servers) s.close();
  for (const s of sockets) s.destroy();
  console.log('\nStopped: all three addresses are closed. Deleting this folder removes everything, except a few game settings your browser keeps for them.');
  process.exit(0);
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, stop);
