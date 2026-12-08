// Where the match's messages go on the page (docs/perf/2026-12-07-big-battles.md, step 3): an offline bot match, a CPU
// profile from the match's start (or from NETIN_FROM seconds into it) for NETIN_SECONDS, then
//   - every message handling task (the worker's onmessage and the coalescer's flush), its length from the profile's
//     samples, and the longest ones broken down by what under Session.onMessage they spent it on,
//   - inclusive ms a second under onMessage by function (each function counted once a sample),
//   - the frame split's net in (perfProbe msg) and effects per frame, average and p95, over the same seconds, and what
//     the message visuals' queue did (game/eventFx.ts: on time, late, let go).
// A page Playwright drives runs every message visual each frame (no budget) and holds the governor at 0; NETIN_QUERY
// `fxbudget=auto&govern=auto` measures them as a player's page runs.
//
//   node tools/perf/net-in.mjs                    (after a build; serves NETIN_DIST on NETIN_PORT, default 4893, which must be free)
//   NETIN_MAP=st_johns  NETIN_MODE=core.ctf  NETIN_BOTS=51  NETIN_GRAPHICS=high  NETIN_SIZE=480x270
//   NETIN_FROM=0 (s after the match starts playing)  NETIN_SECONDS=30  NETIN_QUERY=perfoff=…  NETIN_DIST=dist-prof
//   NETIN_JSON=<file>  NETIN_RAW=<file>.cpuprofile  CHROMIUM=<path>
//
// Names read best from an unminified build: `pnpm --filter @tiletrigger/client exec vite build --minify false --outDir dist-prof`.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.NETIN_PORT ?? '4893';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.NETIN_MAP ?? 'st_johns';
const MODE = process.env.NETIN_MODE ?? 'core.ctf';
const BOTS = Number(process.env.NETIN_BOTS ?? 51);
const GRAPHICS = process.env.NETIN_GRAPHICS ?? 'high';
const FROM = Number(process.env.NETIN_FROM ?? 0);
const SECONDS = Number(process.env.NETIN_SECONDS ?? 30);
const QUERY = process.env.NETIN_QUERY ?? '';
const DIST = process.env.NETIN_DIST ?? 'dist-prof';

try {
  await fetch(CLIENT);
  console.error(`net-in: something already serves ${CLIENT}; set NETIN_PORT to a free port`);
  process.exit(2);
} catch {}
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));
for (let i = 0; ; i++) {
  if (await fetch(CLIENT).then((r) => r.ok, () => false)) break;
  if (i > 240) throw new Error(`${CLIENT} did not come up`);
  await sleep(250);
}

const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${(n.callFrame.url || '').split('/').pop()}:${n.callFrame.lineNumber + 1}`;
const fn = (n) => n.callFrame.functionName || '(anonymous)';

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const [vw, vh] = (process.env.NETIN_SIZE ?? '480x270').split('x').map(Number);
const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
await ctx.addInitScript((g) => {
  try {
    localStorage.setItem('tiletrigger.graphics', g);
    localStorage.setItem('cs.mapVote', '0');
    localStorage.setItem('tiletrigger.frameCap', '0');
  } catch {}
}, GRAPHICS);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
const cdp = await ctx.newCDPSession(page);
await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=${MODE}&bots=${BOTS}${QUERY ? `&${QUERY}` : ''}`);
await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && ['countdown', 'playing'].includes(window.__cs.phase()), null, { timeout: 900000, polling: 100 });
await page.evaluate(() => {
  const me = window.__match?.slots?.[window.__cs.slot];
  if (me) setInterval(() => (me.health = 100), 50);
  const t0 = performance.now();
  setInterval(() => {
    if (window.__cs.local?.state) window.__cs.input.yaw = ((performance.now() - t0) / 1000) * (Math.PI / 4);
  }, 16);
});
if (FROM) await sleep(FROM * 1000);
await page.evaluate(() => {
  const p = window.__perf;
  p.keep = 0;
  p.use('netin', true);
  p.reset();
});
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
await cdp.send('Profiler.start');
await sleep(SECONDS * 1000);
const { profile } = await cdp.send('Profiler.stop');
if (process.env.NETIN_RAW) writeFileSync(process.env.NETIN_RAW, JSON.stringify(profile));
const pageSide = await page.evaluate(() => {
  const f = window.__perf.frames.slice();
  const msg = f.map((x) => x.msg).sort((a, b) => a - b);
  const avg = msg.reduce((a, x) => a + x, 0) / Math.max(1, msg.length);
  return {
    frames: f.length,
    frameMs: f.reduce((a, x) => a + x.dt, 0) / Math.max(1, f.length),
    msgAvg: avg,
    msgP95: msg[Math.floor(msg.length * 0.95)] ?? 0,
    msgMax: msg[msg.length - 1] ?? 0,
    fxAvg: f.reduce((a, x) => a + (x.sys[3] ?? 0), 0) / Math.max(1, f.length),
    fxP95: f.map((x) => x.sys[3] ?? 0).sort((a, b) => a - b)[Math.floor(f.length * 0.95)] ?? 0,
    eventFx: window.__cs?.eventFx?.stats ?? null,
    backlog: window.__sim?.backlog ?? null,
    materials: window.__cs.view.scene.materials.length,
    meshes: window.__cs.view.scene.meshes.length,
    materialKinds: Object.entries(
      window.__cs.view.scene.materials.reduce((m, x) => {
        const k = x.name.replace(/[0-9]+/g, '#').replace(/_[a-z]{1,3}#/g, '_#').slice(0, 40);
        m[k] = (m[k] ?? 0) + 1;
        return m;
      }, {}),
    )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15),
  };
});
await browser.close();

// The profile: each sample's stack, and whether it is under the message handling.
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const stackOf = new Map();
const stack = (id) => {
  let s = stackOf.get(id);
  if (s) return s;
  s = [];
  for (let p = id; p !== undefined; p = parent.get(p)) s.push(byId.get(p));
  s.reverse();
  stackOf.set(id, s);
  return s;
};
const isMsgRoot = (n) => fn(n) === 'receive' || (fn(n) === 'flush' && /netTransport|snapshotMerge|localTransport/.test(n.callFrame.url));
let t = profile.startTime;
const tasks = [];
let cur = null;
const incl = new Map();
const totalMs = (profile.endTime - profile.startTime) / 1000;
for (let i = 0; i < profile.samples.length; i++) {
  t += profile.timeDeltas[i];
  const dt = (profile.timeDeltas[i + 1] ?? 0) / 1000;
  const s = stack(profile.samples[i]);
  const k = s.findIndex(isMsgRoot);
  if (k < 0) {
    if (cur && t / 1000 - cur.end > 2) cur = null;
    continue;
  }
  if (!cur || t / 1000 - cur.end > 2) {
    cur = { start: t / 1000, end: t / 1000, ms: 0, parts: new Map() };
    tasks.push(cur);
  }
  cur.end = t / 1000;
  cur.ms += dt;
  const om = s.findIndex((n) => fn(n) === 'onMessage' && /session/.test(n.callFrame.url));
  const below = om >= 0 ? s.slice(om + 1, om + 3) : s.slice(k + 1, k + 3);
  const part = below.map(fn).join(' > ') || '(self)';
  cur.parts.set(part, (cur.parts.get(part) ?? 0) + dt);
  const seen = new Set();
  for (const n of s.slice(k)) {
    const nm = name(n);
    if (seen.has(nm)) continue;
    seen.add(nm);
    incl.set(nm, (incl.get(nm) ?? 0) + dt);
  }
}
const r1 = (x) => Math.round(x * 10) / 10;
const longest = tasks.slice().sort((a, b) => b.ms - a.ms).slice(0, 10).map((x) => ({
  at: r1((x.start - profile.startTime / 1000) / 1000),
  ms: r1(x.ms),
  parts: [...x.parts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${r1(v)} ${k}`),
}));
const out = {
  map: MAP,
  mode: MODE,
  bots: BOTS,
  query: QUERY,
  from: FROM,
  seconds: SECONDS,
  page: pageSide,
  tasks: tasks.length,
  taskMsAvg: r1(tasks.reduce((a, x) => a + x.ms, 0) / Math.max(1, tasks.length)),
  taskMsPerS: r1(tasks.reduce((a, x) => a + x.ms, 0) / (totalMs / 1000)),
  over30: tasks.filter((x) => x.ms > 30).length,
  longest,
  inclusive: [...incl].sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, v]) => `${r1(v / (totalMs / 1000))} ${k}`),
};
console.log(JSON.stringify(out, null, 1));
if (process.env.NETIN_JSON) writeFileSync(process.env.NETIN_JSON, JSON.stringify(out, null, 1));
process.exit(0);
