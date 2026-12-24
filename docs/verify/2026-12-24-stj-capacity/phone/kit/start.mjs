#!/usr/bin/env node
/**
 * Tile Trigger, the phone test. This computer gives the game to a phone on the same Wi-Fi; the phone measures by itself;
 * the numbers come back here, into results.json beside this file. Node 18 or newer, nothing to install.
 *
 *   node start.mjs                  prints the address for the phone (port 5200, or the next free one)
 *   node start.mjs --port 5300      another port
 *   node start.mjs --places 2       only the first places, to try the kit
 *   node start.mjs --game <dist>    a whole build of the game instead of files/game (pack.mjs: which files are asked for?)
 *
 * The phone's page may ask nothing of any other address (the Content-Security-Policy below), and this file asks nothing of
 * anybody. While it runs, any device on the same network can open the page. Ctrl+C stops it.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILES = path.join(HERE, 'files');
const RESULTS = path.join(HERE, 'results.json');
function fail(sentence) {
  console.error(sentence);
  process.exit(1);
}
if (Number(process.versions.node.split('.')[0]) < 18) fail(`This needs Node 18 or newer, and this is Node ${process.versions.node}: get a newer one from nodejs.org.`);

const opt = { port: 5200, places: 0, game: null, asked: null };
for (let i = 2; i < process.argv.length; i += 2) {
  const flag = process.argv[i].replace(/^--/, '');
  const value = process.argv[i + 1];
  if (!Object.hasOwn(opt, flag) || value === undefined) fail('node start.mjs takes --port <number>; README.txt says the rest.');
  opt[flag] = typeof opt[flag] === 'number' ? Number(value) : path.resolve(value);
}
if (!Number.isInteger(opt.port) || opt.port < 1024 || opt.port > 65000) fail('--port takes a number from 1024 to 65000.');

let kit;
try {
  kit = JSON.parse(fs.readFileSync(path.join(FILES, 'kit.json'), 'utf8'));
} catch {
  fail(`files/kit.json is missing or can't be read in ${HERE}: unpack the zip again.`);
}
const GAME = opt.game ?? path.join(FILES, 'game');
const PLACES = opt.places > 0 ? kit.places.slice(0, opt.places) : kit.places;
const rowOf = (id) => kit.rows.find((r) => r.id === id);

// ---------------------------------------------------------------- the run

/** Every copy once, then every copy again in the opposite order: a phone that warms up slows them all alike. */
const rounds = (level) => [...kit.rows, ...[...kit.rows].reverse()].map((r, i) => ({ row: r.id, level, round: i < kit.rows.length ? 1 : 2, state: 'waiting', tries: 0, load: null, places: [], notes: [] }));
/** A step is left out after this many starts that came to nothing (a phone that runs out of memory loads the page again by itself). */
const TRIES = 3;

let runs = [];
if (fs.existsSync(RESULTS)) {
  try {
    runs = JSON.parse(fs.readFileSync(RESULTS, 'utf8')).runs;
    if (!Array.isArray(runs)) throw new Error();
  } catch {
    fail(`results.json can't be read: move it out of ${HERE} (or delete it) and start again.`);
  }
}
let run = null;
let heard = 0;
let savedAt = 0;
// (Stopped in the middle and started again: the phone goes on where it was, too.)
if (runs.length && !runs.at(-1).ended && runs.at(-1).kit === kit.made && runs.at(-1).of === PLACES.length) run = runs.at(-1);
function save(now = true) {
  if (!run || (!now && Date.now() - savedAt < 3000)) return;
  savedAt = Date.now();
  run.table = table(run);
  // Written whole beside it, then put in its place: a stop halfway never leaves half a file.
  fs.writeFileSync(`${RESULTS}.new`, JSON.stringify({ kit: { commit: kit.commit, from: kit.from, made: kit.made, places: kit.places, rows: kit.rows }, runs }, null, 1));
  fs.renameSync(`${RESULTS}.new`, RESULTS);
}

const LEVELS = { low: 'Low', medium: 'Medium', high: 'High' };
const levelName = (r, level) => (level === 'own' ? LEVELS[r.game?.level] ?? 'its own level' : LEVELS[level]);
function stepFor(r) {
  const i = r.steps.findIndex((s) => s.state === 'waiting' || s.state === 'running');
  if (i < 0) return null;
  const s = r.steps[i];
  const left = PLACES.length - s.places.length + (r.steps.length - i - 1) * PLACES.length;
  const address = `/play/${i}?offline=${kit.map}&test=1&god=1&firstlaunch=1&music=0${rowOf(s.row).query ? `&${rowOf(s.row).query}` : ''}`;
  return { i, address, of: r.steps.length, label: rowOf(s.row).label, round: s.round, level: levelName(r, s.level), from: s.places.length, places: PLACES.length, left };
}
/** A start of a step that came to nothing. */
function stumble(r, s, why) {
  s.tries++;
  s.notes.push(`${new Date().toISOString()} start lost: ${why}`);
  if (s.tries >= TRIES) {
    s.state = 'gave up';
    // (Its other round gets one start, not three.)
    for (const o of r.steps) if (o.row === s.row && o.level === s.level && o.state === 'waiting') o.tries = Math.max(o.tries, TRIES - 1);
  }
  console.log(`    ${rowOf(s.row).label}: ${why}${s.state === 'gave up' ? '; left out' : '; once more'}`);
}
function finish(r) {
  r.ended = new Date().toISOString();
  save();
  console.log(`\nDone.\n\n${asText(r.table)}\n\nEverything is in ${RESULTS}\nThat one file is what we need back. Ctrl+C stops this.\n`);
}

// ---------------------------------------------------------------- the table

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const middle = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
function table(r) {
  return [...new Set(r.steps.map((s) => s.level))].map((level) => {
    const steps = (id, round) => r.steps.find((s) => s.row === id && s.level === level && s.round === round);
    const at = (id, round, k) => steps(id, round)?.places.find((p) => p.k === k);
    const both = (id, k) => [at(id, 1, k), at(id, 2, k)].filter(Boolean);
    // Only places every copy was measured at: one that was left out halfway would be compared on other pictures. (A copy that never
    // came to a place at all doesn't hold up the others.)
    const live = kit.rows.filter((q) => PLACES.some((_, k) => both(q.id, k).length));
    const ks = PLACES.map((_, k) => k).filter((k) => live.length && live.every((q) => both(q.id, k).length));
    const twice = ks.filter((k) => live.every((q) => both(q.id, k).length === 2));
    const rows = kit.rows.map((q) => {
      const load = [1, 2].map((n) => steps(q.id, n)?.load?.shown).filter((x) => x > 0);
      const lost = r.steps.filter((s) => s.row === q.id && s.level === level).reduce((n, s) => n + s.notes.filter((x) => x.includes(' start lost: ')).length, 0);
      if (!ks.length || !live.includes(q)) return { id: q.id, label: q.label, load, lost };
      const per = ks.map((k) => ({ k, ms: mean(both(q.id, k).map((p) => p.ms)), js: mean(both(q.id, k).map((p) => p.js)), draws: mean(both(q.id, k).map((p) => p.draws)), tris: mean(both(q.id, k).map((p) => p.tris)) }));
      const worst = per.reduce((a, b) => (b.ms > a.ms ? b : a));
      return {
        id: q.id, label: q.label, load, lost, ms: mean(per.map((p) => p.ms)), js: mean(per.map((p) => p.js)), draws: mean(per.map((p) => p.draws)), tris: mean(per.map((p) => p.tris)),
        worst: { place: PLACES[worst.k].name, ms: worst.ms }, over60: per.filter((p) => p.ms > 1000 / 60).length, over30: per.filter((p) => p.ms > 1000 / 30).length,
        rounds: twice.length ? [1, 2].map((n) => mean(twice.map((k) => at(q.id, n, k).ms))) : null,
      };
    });
    for (const q of rows) if (q.ms && rows[0].ms) q.more = q.ms / rows[0].ms - 1;
    const pairs = twice.flatMap((k) => live.map((q) => [at(q.id, 1, k).ms, at(q.id, 2, k).ms]));
    return {
      level: levelName(r, level), size: r.game?.drawn ?? null, places: ks.length, of: PLACES.length, rows,
      // How far the same place of the same copy lies apart between its two rounds, and how much slower the second round was.
      apart: pairs.length ? middle(pairs.map(([a, b]) => Math.abs(a - b) / ((a + b) / 2))) : null,
      later: pairs.length ? mean(pairs.map((p) => p[1])) / mean(pairs.map((p) => p[0])) - 1 : null,
    };
  });
}
const percent = (x) => `${x >= 0 ? '+' : '-'}${Math.abs(x * 100).toFixed(0)} %`;
function asText(tables) {
  return tables.map((t) => {
    if (!t.places) return `${t.level}: nothing was measured on every copy.`;
    const head = ['', 'ms a picture', '', 'slowest place', 'draws', 'triangles', 'loading'];
    const body = t.rows.map((q, i) => !q.ms ? [q.label, 'not measured', '', '', '', '', ''] : [q.label, q.ms.toFixed(1), i ? percent(q.more) : '', `${q.worst.ms.toFixed(1)}  ${q.worst.place}`, q.draws.toFixed(0), `${(q.tris / 1e6).toFixed(2)} M`, `${q.load.map((x) => x.toFixed(0)).join(', ')} s`]);
    const wide = head.map((h, c) => Math.max(h.length, ...body.map((b) => b[c].length)));
    const line = (cells) => cells.map((x, c) => (c === 0 || c === 3 ? x.padEnd(wide[c]) : x.padStart(wide[c]))).join('   ').trimEnd();
    const lost = t.rows.filter((q) => q.lost).map((q) => `${q.label} ${q.lost}`);
    return [
      `${t.level}${t.size ? `, ${t.size[0]} x ${t.size[1]} pixels drawn` : ''}, ${t.places} places${t.places < t.of ? ` of ${t.of}` : ''}, each copy in two rounds`, '', line(head), ...body.map(line), '',
      `60 pictures a second need 16.7 ms or less. Places slower than that: ${t.rows.filter((q) => q.ms).map((q) => `${q.label} ${q.over60}`).join(', ')}.`,
      ...(t.apart === null ? [] : [`The same place measured twice lies ${(t.apart * 100).toFixed(1)} % apart (the middle one); the second round was ${Math.abs(t.later * 100).toFixed(0)} % ${t.later < 0 ? 'faster' : 'slower (warmth)'}.`]),
      ...(lost.length ? [`Starts that came to nothing (the notes in results.json say why): ${lost.join(', ')}.`] : []),
    ].join('\n');
  }).join('\n\n');
}

// ---------------------------------------------------------------- answering

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm' };
/** Pages, scripts and workers may load from and talk to this address and nothing else. */
const POLICY = "default-src 'self' blob: data: 'unsafe-inline' 'unsafe-eval'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";
const FIXED = { 'Content-Security-Policy': POLICY, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
function answer(res, code, type, body) {
  // (Nothing is kept by the phone, so every load fetches the same files and the seconds can be compared.)
  res.writeHead(code, { ...FIXED, 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store' });
  res.end(res.req.method === 'HEAD' ? undefined : body);
}
const say = (res, code, sentence) => answer(res, code, TYPES['.txt'], `${sentence}\n`);
const give = (res, value) => answer(res, 200, TYPES['.json'], JSON.stringify(value));

function fileIn(dir, pathname) {
  let name;
  try {
    name = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const parts = name.split(/[\\/]+/).filter(Boolean);
  if (!parts.length || parts.some((p) => p === '..' || p.includes('\0') || p.includes(':'))) return null;
  const file = path.join(dir, ...parts);
  try {
    const stat = fs.statSync(file);
    return stat.isFile() ? { file, size: stat.size } : null;
  } catch {
    return null;
  }
}
/** What the phone fetched since the game's page was last opened. */
let fetched = { files: 0, bytes: 0 };
function sendFile(req, res, { file, size }, keep = false) {
  const head = { ...FIXED, 'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': keep ? 'max-age=3600' : 'no-store', 'Accept-Ranges': 'bytes' };
  let from = 0;
  let to = size - 1;
  let code = 200;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      from = Number(range[1]);
      if (range[2]) to = Math.min(to, Number(range[2]));
    } else from = Math.max(0, size - Number(range[2]));
    if (from > to) {
      res.writeHead(416, { ...head, 'Content-Range': `bytes */${size}` });
      return void res.end();
    }
    code = 206;
    head['Content-Range'] = `bytes ${from}-${to}/${size}`;
  }
  res.writeHead(code, { ...head, 'Content-Length': Math.max(0, to - from + 1) });
  if (req.method === 'HEAD' || to < from) return void res.end();
  if (!keep) {
    fetched.files++;
    fetched.bytes += to - from + 1;
  }
  fs.createReadStream(file, { start: from, end: to }).on('error', () => res.destroy()).pipe(res);
}
function readBody(req, most = 4 << 20) {
  return new Promise((ok, no) => {
    const parts = [];
    let size = 0;
    req.on('data', (d) => ((size += d.length) <= most ? parts.push(d) : (parts.length = 0)));
    req.on('end', () => (size <= most ? ok(JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')) : no(new Error('too long'))));
    req.on('error', no);
  });
}
const asked = new Set();
const missing = new Set();
let playing = null;

const page = () => fs.readFileSync(path.join(FILES, 'page.html'), 'utf8').replace('/*KIT*/', () => `window.KIT = ${JSON.stringify({ rows: kit.rows.map((r) => r.label), places: PLACES.length, minutes: Math.max(1, Math.round((kit.rows.length * 2 * (20 + 1.3 * PLACES.length)) / 60)) })};`);
/** The game's own page with one script before its first: measure.js, told which step this is. */
function gamePage(i) {
  const s = run.steps[i];
  const html = fs.readFileSync(path.join(GAME, 'index.html'), 'utf8');
  let at = -1;
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<script\b/gi)) if (!m[0].startsWith('<!--')) { at = m.index; break; }
  const facts = { step: i, copy: s.row, level: s.level, places: PLACES, from: s.places.length, pictures: s.round === 1 };
  return `${html.slice(0, at)}<script>window.PHONE = ${JSON.stringify(facts)};</script>\n<script src="/-/measure.js"></script>\n${html.slice(at)}`;
}

/** The kit's own addresses, all under /-/ (the game has a folder of nearly every other name). */
async function own(req, res, name) {
  if (name === 'awake.mp4' || name === 'awake.webm' || name === 'measure.js') return sendFile(req, res, fileIn(FILES, name), name !== 'measure.js');
  if (name === 'table') return give(res, { table: run?.table ?? null });
  if (req.method !== 'POST') return say(res, 404, 'Nothing here.');
  let m;
  try {
    m = await readBody(req);
  } catch {
    return say(res, 400, 'Not understood.');
  }
  if (name === 'run') {
    // The page opened again in the middle (the phone ran out of memory, or somebody reloaded it): on from there.
    if (run && !run.ended && m.phone?.agent === run.phone.agent && (m.again || Date.now() - heard < 3600e3)) {
      const s = run.steps[stepFor(run)?.i];
      if (s?.state === 'running') stumble(run, s, `the page was opened again, ${s.places.length} of ${PLACES.length} places were measured`);
    } else if (m.again) {
      // (Loaded again after the end, or when nothing had begun: no new run without a finger on Start.)
      return give(res, { step: null, table: run?.table ?? null });
    } else {
      run = { kit: kit.made, of: PLACES.length, started: new Date().toISOString(), ended: null, phone: m.phone, game: null, steps: rounds('own'), table: null };
      runs.push(run);
      console.log(`  A phone has begun: ${PLACES.length} places, ${run.steps.length} loads.`);
    }
    heard = Date.now();
    const step = stepFor(run);
    if (!step) finish(run);
    return give(res, { step, table: run.table });
  }
  if (!run) return say(res, 409, 'No run is going on.');
  heard = Date.now();
  const s = run.steps[m.step];
  if (!s) return say(res, 400, 'No such step.');
  if (name === 'loaded') {
    // (Counted anew when a copy had to load a second time; the seconds stay those of the first time.)
    s.load = { ...m.load, ...s.load, ...fetched };
    if (!run.game) {
      run.game = m.game;
      // The game picks Low for a phone. A tablet starts on Medium: Low comes after it, in rounds of its own.
      if (m.game.level !== 'low') run.steps.push(...rounds('low'));
    }
    console.log(`  ${m.step + 1} of ${run.steps.length}  ${rowOf(s.row).label}, round ${s.round}, ${levelName(run, s.level)}: loaded in ${m.load.shown.toFixed(1)} s, ${(fetched.bytes / 1e6).toFixed(0)} MB`);
    save();
    return give(res, {});
  }
  if (name === 'place') {
    if (m.copy !== s.row) return say(res, 409, `the page shows ${m.copy}, not ${s.row}`);
    // (`later`: the files fetched since the copy had loaded: a place that still waits for some isn't what a player sees.)
    if (!s.places.some((p) => p.k === m.place.k)) s.places.push({ ...m.place, later: fetched.files - s.load.files });
    save(false);
    return give(res, {});
  }
  if (name === 'note') {
    if (s.notes.length < 40) s.notes.push(`${new Date().toISOString()} ${String(m.what).slice(0, 500)}`);
    return give(res, {});
  }
  if (name === 'next') {
    run.phone.film = m.film;
    if (s.state === 'running') {
      if (m.ended === 'done' && s.places.length === PLACES.length) s.state = 'done';
      else stumble(run, s, String(m.why ?? m.ended).slice(0, 300));
    }
    const step = stepFor(run);
    if (step) save();
    else finish(run);
    return give(res, { step, table: run.table });
  }
  return say(res, 404, 'Nothing here.');
}

const server = http.createServer((req, res) => {
  let at;
  try {
    at = new URL(req.url, 'http://phone').pathname;
    // Results are taken from this kit's own page only, not from another site that is open in some browser of this network.
    const from = req.headers.origin;
    if (from && from !== 'null' && new URL(from).host !== req.headers.host) return say(res, 403, 'Only the page of this address may ask.');
  } catch {
    return say(res, 400, 'Not understood.');
  }
  if (at.startsWith('/-/')) return void own(req, res, at.slice(3)).catch((e) => { console.error(`  ${e.message}`); if (!res.headersSent) say(res, 500, e.message); });
  if (req.method !== 'GET' && req.method !== 'HEAD') return say(res, 405, 'This address only gives files.');
  if (at === '/') return answer(res, 200, TYPES['.html'], page());
  const step = /^\/play\/(\d+)$/.exec(at);
  if (step) {
    const s = run?.steps[Number(step[1])];
    if (!s) return say(res, 404, 'Nothing here.');
    s.state = 'running';
    playing = s;
    fetched = { files: 0, bytes: 0 };
    return answer(res, 200, TYPES['.html'], gamePage(Number(step[1])));
  }
  // The one file in which the copies differ: the map of the step that is open.
  if (at === `/${kit.chunk}` && playing) return sendFile(req, res, fileIn(FILES, rowOf(playing.row).file));
  const found = fileIn(GAME, at);
  asked.add(at);
  if (found) return sendFile(req, res, found);
  if (!missing.has(at) && !kit.absent?.includes(at) && !/^\/(favicon|apple-touch-icon|\.well-known)/.test(at)) {
    missing.add(at);
    console.log(`  Not in this folder: ${at}`);
    if (run) (run.missing ??= []).push(at);
  }
  return say(res, 404, 'Not in this folder.');
});
// (Safari sends its next request on a connection Node has just closed, unless Node waits longer than its usual 5 s.)
server.keepAliveTimeout = 120_000;
server.headersTimeout = 125_000;

/** This computer's addresses in the home network, the likeliest first. */
function addresses() {
  const all = Object.entries(os.networkInterfaces()).flatMap(([name, list]) => (list ?? []).filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => ({ name, ip: a.address })));
  const rank = ({ name, ip }) => (/^(en\d|eth|wl|wi-?fi|ethernet)/i.test(name) ? 0 : 4) + (/docker|veth|vmnet|virtual|vethernet|utun|tun|tap|bridge|br-|zt|tailscale/i.test(name) ? 8 : 0) + (/^192\.168\./.test(ip) ? 0 : /^10\./.test(ip) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3);
  return all.sort((a, b) => rank(a) - rank(b)).map((a) => a.ip);
}
let tried = 0;
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE' && tried++ < 20) return void server.listen(opt.port + tried, '0.0.0.0');
  fail(`This computer wouldn't open port ${opt.port}: ${e.message}`);
});
server.on('listening', () => {
  const port = server.address().port;
  const [first, ...rest] = addresses();
  if (!first) fail('This computer is in no network, so a phone can\'t reach it. Join the Wi-Fi the phone is in and start again.');
  // (A Mac that goes to sleep in the middle would leave the phone waiting. Its own tool keeps it awake for as long as this runs.)
  if (process.platform === 'darwin') spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' }).on('error', () => {});
  console.log(`\nTile Trigger, the phone test\n\n  Open this on your phone (both in the same Wi-Fi):\n\n      http://${first}:${port}\n${rest.length ? `\n  If that doesn't open, try ${rest.map((ip) => `http://${ip}:${port}`).join(' or ')}\n` : ''}\n  Tap Start there and put the phone down. Ctrl+C stops this.\n`);
});
process.on('SIGINT', () => {
  if (run && !run.ended) save();
  if (opt.asked) fs.writeFileSync(opt.asked, JSON.stringify({ asked: [...asked].sort(), missing: [...missing].sort() }, null, 1));
  process.exit(0);
});
server.listen(opt.port, '0.0.0.0');
