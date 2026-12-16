// GPT audit BR03 (docs/audits/gpt/BROWSER-RESUME.md at the audit branch): what the page receives when it comes back
// from a hidden tab or a stall. Measurement only: no game code changes, the hooks live in this script.
//
//   pnpm build && CHROMIUM=<browser> node tools/perf/resume-delay.mjs [map]
//
// A live offline match (RESUME_BOTS, default 16; RESUME_GRAPHICS, default medium; 480 × 270). Each case, after a visible second:
//   visible   nothing happens (the control),
//   hidden-N  the tab is hidden N seconds (another tab brought to the front; RESUME_HIDDEN=5,30),
//   freeze-N  the page's main thread is held N ms (RESUME_FREEZE=150,1500),
// then 3 s visible. From the worker's messages (each stamped `at` when posted: matchHost.ts sinkTo), per case:
// how many arrived while hidden or held and their oldest age; on the first visible frames, the messages per frame,
// the oldest age, the view's tick jump (`__cs.viewTick()`), visual effects started (EventFx.add, and how many ran at
// once: passed through while hidden); the coalescer's merged groups (`__sim.backlog`: merged, most, late). Software
// rendering: ages and frame times are this machine's; what carries over is how the counts and ages move with the case.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = process.env.PERF_PORT ?? '4297';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.argv[2] ?? 'maple_court';
const BOTS = Number(process.env.RESUME_BOTS ?? 16);
const HIDDEN = (process.env.RESUME_HIDDEN ?? '5,30').split(',').filter(Boolean).map(Number);
const FREEZE = (process.env.RESUME_FREEZE ?? '150,1500').split(',').filter(Boolean).map(Number);
const REPEAT = Number(process.env.RESUME_REPEAT ?? 2);
// RESUME_SEATS=2: split screen (`?seats=2`).
const SEATS = Number(process.env.RESUME_SEATS ?? 1);

const preview = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', PORT, '--strictPort', ...(process.env.RESUME_DIST ? ['--outDir', process.env.RESUME_DIST] : [])], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-preview.pid);
  } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 60; i++) {
  if (await fetch(CLIENT).then((r) => r.ok, () => false)) break;
  await sleep(500);
}

// The page's hooks: every worker message (age, kind, visibility, frame), every animation frame (time, view tick),
// every visual effect started. Recording only between __resume.start() and __resume.stop().
function hooks() {
  const R = (window.__resume = { on: false, frame: 0, msgs: [], frames: [], fx: [], start() { this.msgs = []; this.frames = []; this.fx = []; this.on = true; }, stop() { this.on = false; } });
  const rec = (e) => {
    if (!R.on) return;
    const d = e.data;
    if (!d || typeof d !== 'object') return;
    const now = performance.timeOrigin + performance.now();
    R.msgs.push({ t: performance.now(), k: d.k, mt: d.k === 'local' ? d.msg?.t : d.k === 'snap' ? 'snapshot' : undefined, age: typeof d.at === 'number' ? now - d.at : null, vis: document.visibilityState, frame: R.frame });
  };
  const W = window.Worker;
  window.Worker = class extends W {
    constructor(...a) {
      super(...a);
      // The transport sets `onmessage`; a listener added first sees every message before it.
      this.addEventListener('message', rec);
    }
  };
  const tick = () => {
    R.frame++;
    if (R.on) R.frames.push({ t: performance.now(), vis: document.visibilityState, tick: window.__cs?.viewTick?.() ?? null });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  R.wrapFx = () => {
    const fx = window.__cs?.eventFx;
    if (!fx || fx.__wrapped) return !!fx;
    const add = fx.add.bind(fx);
    fx.add = (run, at, transient, now) => {
      if (R.on) R.fx.push({ t: performance.now(), vis: document.visibilityState, frame: R.frame });
      return add(run, at, transient, now);
    };
    fx.__wrapped = true;
    return true;
  };
}

function summarise(c, r, backlog0, backlog1) {
  const { msgs, frames, fx } = r;
  const away = msgs.filter((m) => m.t >= r.awayAt && m.t < r.backAt);
  const ages = (l) => l.map((m) => m.age).filter((a) => a !== null);
  const max = (l) => (l.length ? Math.max(...l) : 0);
  const visFrames = frames.filter((f) => f.t >= r.backAt && f.vis === 'visible');
  const worst = (() => { let w = 0; const all = frames.filter((f) => f.t >= r.awayAt); for (let i = 0; i < all.length; i++) { const prev = i ? all[i - 1].t : r.awayAt; w = Math.max(w, fx.filter((e) => e.t >= prev && e.t < all[i].t).length); } return w; })();
  const first = visFrames.slice(0, 10);
  const perFrame = first.map((f, i) => {
    const next = first[i + 1]?.t ?? f.t + 1e9;
    const prev = i === 0 ? r.backAt : first[i - 1].t;
    const inF = msgs.filter((m) => m.t >= prev && m.t < f.t);
    return { msgs: inF.length, oldest: Math.round(max(ages(inF))), fx: fx.filter((e) => e.t >= prev && e.t < f.t).length, gapMs: Math.round(f.t - prev), next };
  });
  const lastBefore = frames.filter((f) => f.t < r.awayAt && f.tick !== null).at(-1);
  const firstBack = visFrames.find((f) => f.tick !== null);
  const before = msgs.filter((m) => m.t < r.awayAt);
  return {
    case: c,
    awayMs: Math.round(r.backAt - r.awayAt),
    visibleBefore: { msgs: before.length, oldestMs: Math.round(max(ages(before))), avgMs: Math.round(ages(before).reduce((a, b) => a + b, 0) / Math.max(1, ages(before).length)) },
    whileAway: { msgs: away.length, hidden: away.filter((m) => m.vis === 'hidden').length, oldestMs: Math.round(max(ages(away))), fx: fx.filter((e) => e.t >= r.awayAt && e.t < r.backAt).length, frames: frames.filter((f) => f.t >= r.awayAt && f.t < r.backAt).length },
    firstVisibleFrameMs: firstBack ? Math.round(firstBack.t - r.backAt) : null,
    tickJump: lastBefore && firstBack ? Math.round(firstBack.tick - lastBefore.tick) : null,
    firstFrames: perFrame.map(({ msgs: n, oldest, fx: f, gapMs }) => `${n}/${oldest}/${f}/${gapMs}`).join(' '),
    firstFramesFx: perFrame.reduce((a, p) => a + p.fx, 0),
    worstFrameFx: worst,
    firstFramesOldestMs: max(perFrame.map((p) => p.oldest)),
    backlog: { merged: backlog1.merged - backlog0.merged, most: backlog1.most, late: backlog1.late - backlog0.late },
  };
}

// Chrome driven over the DevTools protocol alone: Playwright's pages keep a page "visible" behind another tab (its
// focus emulation and its flags against background throttling), so a hidden tab would never be hidden.
const DBG = Number(PORT) + 1;
const exe = process.env.CHROMIUM;
if (!exe) throw new Error('CHROMIUM=<browser binary> is needed');
const profile = mkdtempSync(join(tmpdir(), 'resume-'));
const chrome = spawn(exe, ['--headless=new', '--no-sandbox', '--no-first-run', `--remote-debugging-port=${DBG}`, `--user-data-dir=${profile}`, '--window-size=480,270', 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => chrome.kill());
let targets = [];
for (let i = 0; i < 40 && !targets.length; i++) {
  await sleep(250);
  targets = await fetch(`http://127.0.0.1:${DBG}/json`).then((r) => r.json(), () => []);
}
const target = targets.find((t) => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let nextId = 0;
const waiting = new Map();
const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id) waiting.get(m.id)?.(m);
  else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? 'error');
};
const send = (method, params = {}) => new Promise((r) => { const id = ++nextId; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
/** `fn` (a function's source) run in the page with `arg`; its (awaited) value. */
const ev = async (fn, arg) => {
  const r = await send('Runtime.evaluate', { expression: `(${fn.toString()})(${JSON.stringify(arg ?? null)})`, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'evaluate failed');
  return r.result?.result?.value;
};
const until = async (fn, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await ev(fn).catch(() => false)) return true;
    await sleep(500);
  }
  return false;
};
await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${hooks.toString()})(); try { localStorage.setItem('tiletrigger.graphics', '${process.env.RESUME_GRAPHICS ?? 'medium'}'); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.frameCap', '0'); } catch {}` });
await send('Page.navigate', { url: `${CLIENT}/?offline=${MAP}&gamemode=core.tdm&bots=${BOTS}&god=1${SEATS > 1 ? `&seats=${SEATS}` : ''}` });
if (!(await until(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', 600000))) throw new Error('the match did not start');
await until(() => window.__resume.wrapFx(), 20000);
// Settle (streaming props, shaders).
await sleep(8000);
const cases = [];
for (let k = 0; k < REPEAT; k++) {
  cases.push('visible');
  for (const s of HIDDEN) cases.push(`hidden-${s}`);
  for (const ms of FREEZE) cases.push(`freeze-${ms}`);
}
const backlog = () => ev(() => ({ ...(window.__sim?.backlog ?? { merged: 0, most: 0, late: 0 }) }));
const rows = [];
for (const c of cases) {
  const backlog0 = await backlog();
  await ev(() => window.__resume.start());
  await sleep(1000);
  const awayAt = await ev(() => performance.now());
  if (c.startsWith('hidden-')) {
    // Another tab in the same window, in front; then this one again.
    const other = await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
    await sleep(200);
    const vis = await ev(() => document.visibilityState);
    if (vis !== 'hidden') console.log(`${c}: the page still reads ${vis} with another tab in front`);
    await sleep(Number(c.slice(7)) * 1000 - 200);
    await fetch(`http://127.0.0.1:${DBG}/json/activate/${target.id}`);
    await fetch(`http://127.0.0.1:${DBG}/json/close/${other.id}`);
  } else if (c.startsWith('freeze-')) {
    await ev((ms) => {
      const end = performance.now() + ms;
      while (performance.now() < end);
    }, Number(c.slice(7)));
  } else await sleep(1000);
  const backAt = await ev(() => performance.now());
  await sleep(3000);
  const r = await ev(() => {
    window.__resume.stop();
    const R = window.__resume;
    return { msgs: R.msgs, frames: R.frames, fx: R.fx };
  });
  const s = summarise(c, { ...r, awayAt, backAt }, backlog0, await backlog());
  rows.push(s);
  console.log(JSON.stringify(s));
}
console.log(`\n${MAP}, ${BOTS} bots. First visible frames: messages / oldest age ms / effects started / ms since the previous frame.`);
console.log('| Case | Away ms | Visible before: msgs, avg / oldest ms | While away: msgs (hidden), oldest ms, effects, frames | First visible frame ms | Tick jump | First 10 frames | Effects in them | Merged / most / late | Worst frame effects |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const s of rows) console.log(`| ${s.case} | ${s.awayMs} | ${s.visibleBefore.msgs}, ${s.visibleBefore.avgMs} / ${s.visibleBefore.oldestMs} | ${s.whileAway.msgs} (${s.whileAway.hidden}), ${s.whileAway.oldestMs}, ${s.whileAway.fx}, ${s.whileAway.frames} | ${s.firstVisibleFrameMs} | ${s.tickJump} | ${s.firstFrames} | ${s.firstFramesFx} | ${s.backlog.merged} / ${s.backlog.most} / ${s.backlog.late} | ${s.worstFrameFx} |`);
if (errors.length) console.log(`page errors: ${errors.join('; ')}`);
ws.close();
chrome.kill();
stop();
process.exit(0);
