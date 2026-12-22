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

/** What the kit was packed for: the two revisions, the match both builds start and how many shots a run has. */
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
/** The drill's own checks on itself: they should be 0. */
const CHECKS = ['unlike', 'lost', 'stampOff'];
/** What every result has to carry (drill.js says what each is). */
const COUNTS = ['fired', 'hit', 'onBody', 'onBodyHit', 'firedAfterCover', 'afterCover', 'pairedToday', 'pairedB1', 'pairedAfterCoverToday', 'pairedAfterCoverB1', ...CHECKS];
/** Every run so far, read from the file each time: this folder may be running twice, on other ports. */
function readRuns() {
  if (!fs.existsSync(RESULTS)) return [];
  const { runs } = JSON.parse(fs.readFileSync(RESULTS, 'utf8'));
  if (!Array.isArray(runs)) throw new Error('no runs in it');
  return runs;
}
function saveRuns(runs) {
  // Written whole beside it, then put in its place: a stop halfway never leaves half a file. One line a run, with everything the drill sent.
  fs.writeFileSync(`${RESULTS}.new`, `{"runs": [\n${runs.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`);
  fs.renameSync(`${RESULTS}.new`, RESULTS);
}
try {
  readRuns();
} catch {
  fail(`results.json can't be read: move it out of ${HERE} (or delete it) and start again.`);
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
  if (r.afterCover > r.firedAfterCover) return 'afterCover is more than firedAfterCover';
  return null;
}

/** What a run is played for: every setting is played for A and again for B, and the two never share a cell. */
const BLOCKS = {
  A: { title: 'A: accuracy', todo: 'Shoot at the body as you see it, not ahead of it, all along the run.', card: 'Shoot all along the run.', key: 'Counted', of: 'of the shots<br>on the body' },
  B: { title: 'B: hits after cover', todo: 'Shoot only as the runner reaches the white truck, right up to the moment it disappears.', card: 'Shoot only as the runner reaches the white truck, right up to the moment it disappears.', key: 'Hits', of: 'of the shots fired<br>after cover' },
};

/** A run with a second person running (the drill's &runner=hand) is another test: kept in results.json, not in the table. So is one opened without A or B. */
const byHand = (r) => r.runner === 'hand';
const noBlock = (r) => !byHand(r) && !Object.hasOwn(BLOCKS, r.block);

/** The cells, eight for A and eight for B, each with all its runs added up. */
function cells(runs) {
  const out = [];
  for (const block of Object.keys(BLOCKS))
    for (const fps of [30, 60])
      for (const shooter of [1, 2])
        for (const b of BUILDS) {
          const mine = runs.filter((r) => r.block === block && r.build === b.name && r.fps === fps && r.shooter === shooter && !byHand(r));
          const cell = { block, build: b.name, label: b.label, fps, shooter, runs: mine.length };
          for (const k of COUNTS) cell[k] = mine.reduce((sum, r) => sum + r[k], 0);
          cell.fpsLow = mine.length ? Math.min(...mine.map((r) => r.fpsMeasured)) : null;
          cell.fpsHigh = mine.length ? Math.max(...mine.map((r) => r.fpsMeasured)) : null;
          out.push(cell);
        }
  return out;
}
/** A run in a few words, for the question before it is taken out. */
const inWords = (r) => `${noBlock(r) || !r.block ? '' : `${r.block}, `}${BUILDS.find((b) => b.name === r.build).label}, ${r.fps} frames a second, Player ${r.shooter} shooting, ${r.fired} shots${byHand(r) ? ', a second person running' : ''}`;
function table() {
  const runs = readRuns();
  const last = runs.at(-1);
  return { cells: cells(runs), byHand: runs.filter(byHand).length, noBlock: runs.filter(noBlock).length, last: last ? { at: last.at, what: inWords(last) } : null };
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

/**
 * The build's own page with the same lines before its first script in both builds; only the name and revision differ:
 * which build it is, the frame rate and graphics from the address, and the drill. Once the drill has saved a run,
 * closing its tab asks nothing (before that, the game's own question stays). A run for A or B sends its result to the start
 * page's /A or /B, and the drill's card says what to do in it.
 */
function gamePage(b, block) {
  const html = fs.readFileSync(fileOf(b.dirs, '/index.html').file, 'utf8');
  let at = -1;
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<script\b/gi)) {
    if (m[0].startsWith('<!--')) continue;
    at = m.index;
    break;
  }
  const todo = block ? `${BLOCKS[block].title}. ${BLOCKS[block].card}` : '';
  const lines = `<script>
      window.__trialBuild = ${JSON.stringify({ name: b.name, sha: b.sha, home: block ? `${HOME}/${block}` : HOME })};
      (function () {
        var q = new URLSearchParams(location.search), fps = q.get('fps'), gfx = q.get('gfx');
        try {
          if (fps === '30' || fps === '60') localStorage.setItem('tiletrigger.frameCap', fps);
          if (gfx === 'low' || gfx === 'medium' || gfx === 'high') localStorage.setItem('tiletrigger.graphics', gfx);
        } catch (e) {}
        addEventListener('beforeunload', function (e) { if (window.__drill && window.__drill.sent) e.stopImmediatePropagation(); }, true);
        var todo = ${JSON.stringify(todo)}, look = todo && q.get('drill') === '1' && setInterval(function () {
          var card = document.getElementById('drill-card'), line = document.createElement('div');
          if (!card) return;
          clearInterval(look);
          line.id = 'trial-todo';
          line.style.cssText = 'max-width:250px;margin:6px 0';
          line.textContent = todo;
          card.insertBefore(line, card.lastChild);
        }, 250);
      })();
    </script>
    <script src="/drill.js"></script>
    `;
  return html.slice(0, at) + lines + html.slice(at);
}

/** Files the game asks for that neither full build has (it goes on without them): not this folder's fault. */
const ABSENT = new Set(kit.absent ?? []);
const missingLog = path.join(HERE, 'missing.log');
function notHere(b, pathname) {
  console.log(`  Not in this folder: ${b.label} asked for ${pathname}`);
  try {
    fs.appendFileSync(missingLog, `${new Date().toISOString()} ${b.name} ${pathname}\n`);
  } catch {
    // (The folder can't be written to: the line above has it.)
  }
}

function gameRequest(b, req, res, pathname, query) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return say(res, 405, 'This address only gives files.');
  if (pathname === '/' || pathname === '/index.html') return answer(res, 200, TYPES['.html'], gamePage(b, Object.hasOwn(BLOCKS, query.get('compare')) ? query.get('compare') : undefined), { 'Content-Security-Policy': GAME_POLICY });
  const found = fileOf(pathname === '/drill.js' ? [HERE] : b.dirs, pathname);
  if (found) return sendFile(req, res, found);
  // (Chrome's developer tools ask for this one of any local page.)
  if (!pathname.startsWith('/.well-known/') && !ABSENT.has(pathname)) notHere(b, pathname);
  return say(res, 404, 'Not in this folder.');
}

function readBody(req, most) {
  return new Promise((ok, no) => {
    const parts = [];
    let size = 0;
    req.on('data', (d) => {
      size += d.length;
      if (size <= most) parts.push(d);
      else parts.length = 0;
    });
    req.on('end', () => (size <= most ? ok(Buffer.concat(parts).toString('utf8')) : no(new Error('too long'))));
    req.on('error', no);
  });
}

async function homeRequest(req, res, address) {
  const origin = req.headers.origin;
  // A run for A or B knows this page as /A or /B: its result comes there, and its card's link leads there.
  const [, block, pathname] = /^\/([AB])(\/.*)$/.exec(address) ?? [, undefined, address];
  if (block && pathname !== '/result') {
    res.writeHead(302, { Location: `${HOME}/`, 'Cache-Control': 'no-store' });
    return void res.end();
  }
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
    // One that isn't kept is answered with the reason in a sentence: the drill's card shows it.
    const turnAway = (code, why) => {
      console.log(`  A result from ${b.label} was not kept: ${why}.`);
      return say(res, code, `${why}.`, cors);
    };
    // (Read as JSON whatever type it says it is: the drill sends text/plain, which a browser posts without asking first.)
    let r;
    try {
      r = JSON.parse(await readBody(req, 8 << 20)); // (With every shot of the run in it.)
    } catch {
      return turnAway(400, 'it is not JSON, or too long');
    }
    const wrong = wrongWith(r, b);
    if (wrong) return turnAway(400, wrong);
    let runs;
    try {
      runs = [...readRuns(), { at: new Date().toISOString(), ...r, block }];
      saveRuns(runs);
    } catch (e) {
      return turnAway(500, `results.json could not be written (${e.code ?? e.message})`);
    }
    const kept = runs.at(-1);
    const cell = cells(runs).find((c) => c.block === block && c.build === b.name && c.fps === r.fps && c.shooter === r.shooter);
    console.log(`  Kept: ${inWords(kept)} (${byHand(kept) ? 'not in the table' : noBlock(kept) ? 'opened without A or B: not in the table' : `${cell.fired} in ${cell.runs} ${cell.runs === 1 ? 'run' : 'runs'} so far`}).`);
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
    return sayJson(res, 200, table());
  }
  if (pathname === '/take-out') {
    if (req.method !== 'POST' || origin !== HOME) return say(res, 403, 'Only the start page takes a run out.');
    try {
      // The run the question named, and only while it is still the last one: another may have been saved since.
      const at = await readBody(req, 100).catch(() => null);
      const runs = readRuns();
      const last = runs.pop();
      if (!last || last.at !== at) return say(res, 409, 'That is not the last run any more.');
      saveRuns(runs);
      console.log(`  Taken out: ${inWords(last)}.`);
      return sayJson(res, 200, table());
    } catch (e) {
      return say(res, 500, `results.json could not be written (${e.code ?? e.message}).`);
    }
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return say(res, 405, 'This address only gives the start page.');
  if (pathname === '/') return answer(res, 200, TYPES['.html'], homePage(), { 'Content-Security-Policy': HOME_POLICY });
  if (pathname === '/results') return sayJson(res, 200, table());
  if (pathname === '/favicon.ico') {
    res.writeHead(204);
    return void res.end();
  }
  return say(res, 404, 'Nothing here: the start page is at /.');
}

// ---------------------------------------------------------------- the start page

function homePage() {
  const facts = JSON.stringify({ match: kit.match, todo: Object.fromEntries(Object.entries(BLOCKS).map(([k, b]) => [k, `${b.title}. ${b.todo}`])), builds: BUILDS.map(({ name, label, origin }) => ({ name, label, origin })) }).replace(/</g, '\\u003c');
  const pick = (name, legend, values) => `<fieldset><legend>${legend}</legend><div class="set">${values.map(([value, text, on]) => `<label><input type="radio" name="${name}" value="${value}"${on ? ' checked' : ''}>${text}</label>`).join('')}</div></fieldset>`;
  const sheet = ([name, b]) => `<div class="table"><table id="sheet-${name}">
  <caption>${b.title}</caption>
  <colgroup>${[12, 13, 10, 23, 9.5, 7.5, 9.5, 15.5].map((w) => `<col style="width:${w}%">`).join('')}</colgroup>
  <thead>
    <tr>
      <th class="text" rowspan="2" scope="col">Frames<br>a second</th><th class="text" rowspan="2" scope="col">Who<br>shoots</th><th class="text" rowspan="2" scope="col">Build</th>
      <th class="key" rowspan="2" scope="col">${b.key}<small>${b.of}</small></th>
      <th class="over set2" colspan="2" scope="colgroup">Same shots</th>
      <th class="set2" rowspan="2" scope="col">Shots</th><th rowspan="2" scope="col">Measured</th>
    </tr>
    <tr><th class="set2" scope="col">as Today</th><th scope="col">as B1</th></tr>
  </thead>
</table></div>`;
  const button = (b) => `<a class="go" id="go-${b.name}" href="${b.origin}/" target="tile-trigger-run">${b.label}<small>revision ${b.sha}</small></a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tile Trigger: Today or B1</title>
<link rel="icon" href="data:,">
<style>
  :root { color-scheme: light dark; --ground: #f6f6f3; --card: #ffffff; --ink: #1c1d1f; --quiet: #55585e; --line: #cfd1cd; --go: #23456f; --go-ink: #ffffff; --pick: #e3eaf3; --key: #eef2f8; --warn: #a14a00; }
  @media (prefers-color-scheme: dark) { :root { --ground: #15171a; --card: #1e2125; --ink: #eceded; --quiet: #a9aeb5; --line: #3b4047; --go: #a9c7ec; --go-ink: #10161e; --pick: #2b3a4c; --key: #232d39; --warn: #f0a35c; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--ground); color: var(--ink); font: 17px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif; }
  /* (So that both buttons are whole in a window of 1280 by 720.) */
  main { max-width: 1240px; margin: 0 auto; padding: 20px 24px 48px; }
  h1 { margin: 0 0 8px; font-size: 28px; line-height: 1.25; }
  h2 { margin: 40px 0 4px; font-size: 21px; }
  p { margin: 0 0 12px; max-width: 80ch; }
  .quiet { color: var(--quiet); font-size: 15px; }
  .choices { display: flex; flex-wrap: wrap; gap: 16px 32px; margin: 20px 0 12px; }
  #todo { max-width: none; margin-bottom: 16px; font-weight: 600; }
  fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
  legend { padding: 0; margin-bottom: 6px; font-weight: 600; }
  .set { display: inline-flex; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; background: var(--card); }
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
  .sheets { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 560px), 1fr)); gap: 16px; margin: 16px 0; }
  .table { overflow-x: auto; border: 1px solid var(--line); border-radius: 10px; background: var(--card); }
  caption { padding: 10px 10px 4px; font-size: 18px; font-weight: 700; text-align: left; }
  /* (The same widths in both tables, so that their rows line up.) */
  table { width: 100%; min-width: 570px; table-layout: fixed; border-collapse: collapse; font-size: 15px; font-variant-numeric: tabular-nums; }
  th, td { padding: 8px 6px; text-align: right; vertical-align: bottom; }
  thead th { font-weight: 600; line-height: 1.3; }
  th.text, td.text { text-align: left; }
  th.over { text-align: center; border-bottom: 1px solid var(--line); }
  tbody { border-top: 1px solid var(--line); }
  tbody th, tbody td { vertical-align: baseline; }
  tbody th { font-weight: 600; white-space: nowrap; }
  tbody th.build { font-weight: 400; }
  .set2 { border-left: 1px solid var(--line); }
  th:first-child:not(.build) { padding-left: 10px; }
  th:last-child, td:last-child { padding-right: 10px; }
  th small { display: block; font-size: 13px; font-weight: 400; color: var(--quiet); }
  .key { background: var(--key); border-left: 1px solid var(--line); }
  tbody td { white-space: nowrap; }
  td.key b { font-size: 21px; line-height: 1.2; }
  td i { font-style: normal; color: var(--quiet); }
  td.more { color: var(--quiet); }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; margin: 0 0 20px; font-size: 15px; color: var(--quiet); }
  dt { color: var(--ink); }
  dd { margin: 0; }
  .warn { padding: 10px 14px; border-left: 4px solid var(--warn); background: var(--card); }
  [hidden] { display: none; }
  button { font: inherit; padding: 9px 18px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); color: var(--ink); cursor: pointer; }
  button:disabled { color: var(--quiet); opacity: 0.6; cursor: default; }
  @media (max-width: 640px) { dl { grid-template-columns: 1fr; } dd { margin-bottom: 8px; } }
</style>
</head>
<body>
<main>
<h1>Tile Trigger: Today or B1</h1>
<p>Both buttons start the same match with two players on one screen. They differ in one thing: Today judges a shot by where the target was one frame after the picture you aimed at, B1 by the picture itself.</p>
<p>One person is enough. The mouse always shoots, whichever player’s half of the screen you play: the upper one for Player 1, the lower one for Player 2. The other player runs to cover and back by itself. A run opens in its own tab and ends after ${kit.shots ?? 60} shots. When its card says “Saved.”, come back by the card’s link or by closing that tab. Use one browser for everything, Chrome or Safari.</p>
<p>Play A first: 30 and 60 frames a second, Player 1 and Player 2, each with Today and with B1. That is eight runs, about 20 minutes, and worth it alone if the evening is short. Then play the same eight for B, about 30 minutes, because each pass leaves time for only one or two shots. Expect only a few hits after cover in a run: about 6 of 60 shots in our own trial. That is too few to compare Today with B1 by that number. Look at “Same shots”, and at how it felt.</p>
<p>If the picture hitches for a tenth of a second or more while you shoot, B1 counts more hits after cover than a finished version would. Repeat that run: leave it before it ends, so that it isn’t counted, and start it again. If it has ended already, take it out first with “Take out the last run” under the tables.</p>

<div class="choices">
  ${pick('compare', 'What to compare', Object.entries(BLOCKS).map(([k, b], i) => [k, b.title, !i]))}
  ${pick('shooter', 'Who shoots', [['1', 'Player 1', true], ['2', 'Player 2']])}
  ${pick('fps', 'Frames a second', [['30', '30'], ['60', '60', true]])}
  ${pick('gfx', 'Graphics', [['low', 'Low'], ['medium', 'Medium', true], ['high', 'High']])}
</div>
<p id="todo" role="status"></p>
<div class="start">${BUILDS.map(button).join('')}</div>

<h2>Results so far</h2>
<p class="quiet">Filled in after each run; a run you play again is added to the first. These are counts, not a verdict: with few shots, two builds differ by chance alone.</p>
<div class="sheets">${Object.entries(BLOCKS).map(sheet).join('')}</div>
<p class="warn" id="warn" role="alert" hidden></p>
<p class="quiet" id="apart" hidden></p>
<dl>
  <dt>A: counted</dt><dd>Of the shots with the crosshair on the target’s body in the last picture before the click, how many the match counted. The area taken as the body is a little wider than the body, so perfect aim stays below 100%.</dd>
  <dt>B: hits</dt><dd>Of the shots fired when the target was already fully behind cover, how many still hit.</dd>
  <dt>Same shots</dt><dd>The shots of the column before, each judged twice, as Today would and as B1 would, whichever build was running: the hits each way.</dd>
  <dt>Measured</dt><dd>The frames a second really drawn. If that is far below your choice, choose lower graphics, and the same for both builds.</dd>
</dl>
<p><button type="button" id="take-out" disabled>Take out the last run</button> <button type="button" id="clear">Clear results</button> <span class="quiet" id="said" role="status"></span></p>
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
    $('todo').textContent = FACTS.todo[c.compare];
    FACTS.builds.forEach(function (b) { $('go-' + b.name).href = b.origin + '/?' + FACTS.match + '&compare=' + c.compare + '&shooter=' + c.shooter + '&fps=' + c.fps + '&gfx=' + c.gfx; });
  }
  // The choices stay as they were when you come back from a run or start the kit again, and are the same in every tab with this page.
  function recall() {
    try {
      var kept = JSON.parse(localStorage.getItem(KEEP) || '{}');
      inputs.forEach(function (i) { if (kept[i.name] === i.value) i.checked = true; });
    } catch (e) {}
    links();
  }
  inputs.forEach(function (i) { i.addEventListener('change', function () { try { localStorage.setItem(KEEP, JSON.stringify(choices())); } catch (e) {} links(); }); });
  addEventListener('storage', recall);
  recall();

  function cellOf(tag, text, cls) { var e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; }
  function rate(c) {
    if (!c.runs) return '–';
    var a = c.fpsLow.toFixed(1), b = c.fpsHigh.toFixed(1);
    return a === b ? a : a + '–' + b;
  }
  function show(cells) {
    [].slice.call(document.querySelectorAll('.sheets tbody')).forEach(function (b) { b.remove(); });
    var body = null;
    cells.forEach(function (c, i) {
      if (i % 2 === 0) body = $('sheet-' + c.block).appendChild(document.createElement('tbody'));
      var row = body.insertRow(), none = !c.runs, A = c.block === 'A';
      row.id = [c.block, c.build, c.fps, c.shooter].join('-');
      if (i % 2 === 0) {
        [String(c.fps), 'Player ' + c.shooter].forEach(function (t) { var h = cellOf('th', t, 'text'); h.scope = 'rowgroup'; h.rowSpan = 2; row.append(h); });
      }
      var name = cellOf('th', c.label, 'text build');
      name.scope = 'row';
      // The answer, then the same shots judged both ways, then how many shots and at what rate.
      var key = cellOf('td', '', 'key'), good = A ? c.onBodyHit : c.afterCover, of = A ? c.onBody : c.firedAfterCover;
      key.append(cellOf('b', A ? (of ? Math.round((100 * good) / of) + '%' : '–') : (none ? '–' : String(good))));
      if (!none) key.append(cellOf('i', A ? ' ' + good + ' of ' + of : ' of ' + of));
      row.append(name, key);
      row.append(cellOf('td', none ? '–' : String(A ? c.pairedToday : c.pairedAfterCoverToday), 'more set2'), cellOf('td', none ? '–' : String(A ? c.pairedB1 : c.pairedAfterCoverB1), 'more'));
      row.append(cellOf('td', none ? '–' : String(c.fired), 'more set2'), cellOf('td', rate(c), 'more'));
    });
  }
  // The drill's own checks, which should be 0, and the runs that aren't in the table.
  function notes(d) {
    var bad = d.cells.filter(function (c) { return c.unlike || c.lost || c.stampOff; }).map(function (c) {
      return c.block + ', ' + c.label + ' at ' + c.fps + ' frames a second with Player ' + c.shooter + ' shooting (' + c.unlike + ' shots judged differently from the match, ' + c.lost + ' not judged, ' + c.stampOff + ' sent for another picture than the one shown)';
    });
    $('warn').hidden = !bad.length;
    $('warn').textContent = bad.length ? 'The drill’s own checks failed, so don’t rely on these numbers: ' + bad.join('; ') + '.' : '';
    var apart = [[d.byHand, 'with a second person running'], [d.noBlock, 'opened without A or B']].filter(function (x) { return x[0]; }).map(function (x) { return (x[0] === 1 ? '1 run ' : x[0] + ' runs ') + x[1]; });
    $('apart').hidden = !apart.length;
    $('apart').textContent = apart.length ? 'Kept in results.json, not in the tables: ' + apart.join(', ') + '.' : '';
  }
  var last = '', newest = null;
  function refresh() {
    return fetch('/results', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      var now = JSON.stringify(d);
      if (now !== last) { show(d.cells); notes(d); }
      last = now;
      newest = d.last;
      $('take-out').disabled = !newest;
      if (stopped) { stopped = false; $('said').textContent = ''; }
    }).catch(function () { stopped = true; $('said').textContent = 'The kit has stopped: start it again in Terminal with node start.mjs.'; });
  }
  var stopped = false;
  refresh();
  setInterval(function () { if (!document.hidden) refresh(); }, 3000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { recall(); refresh(); } });
  addEventListener('pageshow', function () { recall(); refresh(); });
  $('take-out').addEventListener('click', function () {
    var run = newest;
    if (!confirm('Take out the last run? It is ' + run.what + ', saved at ' + new Date(run.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '. Its shots leave the tables and results.json, and that can’t be undone.')) return;
    fetch('/take-out', { method: 'POST', body: run.at }).then(function (r) { if (!r.ok) throw 0; return refresh(); }).then(function () { $('said').textContent = 'Taken out: ' + run.what + '.'; }).catch(function () { $('said').textContent = 'That run could not be taken out.'; });
  });
  $('clear').addEventListener('click', function () {
    if (!confirm('Clear all results? This empties results.json and can’t be undone.')) return;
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
const servers = [homeRequest, ...BUILDS.map((b) => (req, res, pathname, query) => gameRequest(b, req, res, pathname, query))].map((handle, i) => {
  const mine = `${HOST}:${options.port + i}`;
  const server = http.createServer((req, res) => {
    // Opened as localhost: on to the address the pages know each other by.
    if (req.headers.host !== mine) {
      res.writeHead(302, { Location: `http://${mine}${req.url.startsWith('/') ? req.url : '/'}` });
      return void res.end();
    }
    Promise.resolve()
      .then(() => {
        const url = new URL(req.url, `http://${mine}`);
        return handle(req, res, url.pathname, url.searchParams);
      })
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
