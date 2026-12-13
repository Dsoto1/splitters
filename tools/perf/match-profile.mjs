// A match's memory and frame time, measured in one page (docs/PERF_FLAVIUS_MEMORY_2026-11-16.md): an offline bot match
// on a map, then in turn
//   1. the frame split for PROF_SECONDS (the game's own probe: characters, clips, skinning, effects, render parts and
//      the counts, per frame),
//   2. a CPU profile for PROF_SECONDS (the top functions by self time, and the garbage collector's share),
//   3. an allocation profile for PROF_SECONDS (V8's sampling heap profiler, garbage included: MB a second, and the top
//      allocating functions),
//   (gc) the garbage collector on the page's thread for PROF_SECONDS (a trace): scavenges and full collections, their
//      ms a second and longest pause, MB freed a second, and how fast the old space fills between full collections
//      (docs/perf/2026-12-07-big-battles.md, step 4),
//   0. (before them) what the heap holds by where it was allocated: V8's sampling heap profiler from the page's load to
//      the end of the warm-up, live objects only, summed by the allocating function and by the first of our own
//      functions on its stack (a full heap snapshot of a 1 GB heap crashed the renderer here),
//   (census) the distances of the characters in view, four times a second for PROF_SECONDS, and from them the character
//      evaluations a second the animation LOD makes at 39 and 60 fps with and without the crowd rule
//      (tools/perf/anim-census.mjs: counted, not timed, so SwiftShader's frame rate doesn't matter),
//   (bodies) the body pool over the measured steps (game/bodyPool.ts): avatars' bodies built and taken from the pool,
//      bodies put in it, let go when it was full, and its size (PROF_POOL=<n> sets the size, for comparing sizes),
//   (uploads) texture uploads and shader builds in the page, by who they were for (tools/perf/glUploads.mjs): at the
//      load, in the first seconds of play (PROF_WARM) and over PROF_SECONDS; a second each, the ms, and the frames with
//      a character's upload or a body's shader build in them (docs/perf/2026-12-10-char-warmup.md),
//   4. the heap: before and after a full collection, and the engine's counts (window.__memory, and the CPU-side copies
//      of geometry and textures it keeps).
//
//   node tools/perf/match-profile.mjs                (after `pnpm build`; serves the build on PROF_PORT, default 4881)
//   PROF_MAP=sandfall_colosseum   PROF_BOTS=64   PROF_MODE=core.tdm   PROF_GRAPHICS=medium
//   PROF_SIZE=480x270 (the viewport: SwiftShader draws every pixel on the CPU)   PROF_WARM=25 (seconds before measuring)   PROF_SECONDS=15   PROF_QUERY=perfoff=animcrowd (more URL parameters)
//   PROF_STEPS=live,census,split,cpu,alloc,gc,heap (which steps)   PROF_JSON=<file> (results)
//   PROF_RAW=<prefix>  also the raw profiles (<prefix>.cpuprofile, -alloc/-live.heapprofile, for DevTools)
//   PROF_GIVE=core.pistol  your own player given and holding this weapon (first-person holds: a pistol's is the costliest)
//   PROF_ARM=core.goo_gun,core.bubble_blaster  every bot given and holding one of these (in turn), again every 2 s (a crowd firing them);
//      reports splashes a second by weapon and the events the match sends a second (count, JSON bytes; `explode` alone)
//   PROF_POOL=24  the body pool's size in all (game/bodyPool.ts; PROF_QUERY=perfoff=bodypool for the old 16)
//   PROF_ROAM=3  your own player moved every 3 s to a few metres from another living player, in turn (as a player runs
//      through a crowd: bodies keep coming near; with the uploads step, the near bodies' sharp maps come and go)
//   PROF_DIST=dist-prof   the build to serve (names read better from `vite build --minify false --outDir dist-prof`)
//   PROF_URL=<url> a client already being served;   CHROMIUM=<path> another Chromium
//   PROF_DEVICE=tablet  an iPad (Safari's desktop-mode user agent with touch points: tablet defaults apply, the device
//      cap too)   PROF_CPU=4  CDP CPU throttling of the page (and its match worker) by this factor
//      (docs/perf/2026-12-08-ipad-load-speed.md: the iPad-class profile)
//   PROF_NET=8  the page's network throttled to this many Mbit/s (PROF_RTT=<ms>, default 60), as a slow line: with
//      PROF_CPU, the slow machine whose start gate's cap ends the warm-up before every file is in
//      (docs/perf/2026-12-10-char-warmup.md, "Step 2")
//
//   PROF_NODRAW=1  WebGL's draw calls do nothing during the measured seconds (counted): the frame left is script and the
//      engine's per-draw work, at a frame rate a CPU profile can read (use with PROF_STEPS=split,cpu and PROF_RAW)
//
// Software rendering (SwiftShader) here: render times are the CPU drawing pixels, so lean on the script's own parts,
// allocation, heap and GC time.
import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { glUploadsInit, readEvents, summarise, uploadOwner } from './glUploads.mjs';

const PORT = process.env.PROF_PORT ?? '4881';
const CLIENT = process.env.PROF_URL ?? `http://127.0.0.1:${PORT}`;
const MAP = process.env.PROF_MAP ?? 'sandfall_colosseum';
const BOTS = Number(process.env.PROF_BOTS ?? 64);
const MODE = process.env.PROF_MODE ?? 'core.tdm';
const GRAPHICS = process.env.PROF_GRAPHICS ?? 'medium';
const WARM = Number(process.env.PROF_WARM ?? 25);
const SECONDS = Number(process.env.PROF_SECONDS ?? 15);
const QUERY = process.env.PROF_QUERY ? `&${process.env.PROF_QUERY}` : '';
const STEPS = new Set((process.env.PROF_STEPS ?? 'live,census,split,cpu,alloc,gc,heap').split(','));
const DIST = process.env.PROF_DIST ?? 'dist';
const POOL = Number(process.env.PROF_POOL ?? 0);
const GIVE = process.env.PROF_GIVE ?? '';
const ROAM = Number(process.env.PROF_ROAM ?? 0);
const ARM = (process.env.PROF_ARM ?? '').split(',').filter(Boolean);
/** PROF_RAW=<file prefix>: the raw profiles too (open a .heapprofile or .cpuprofile in DevTools). */
const RAW = process.env.PROF_RAW;
const DEVICE = process.env.PROF_DEVICE ?? 'desktop';
const CPU_RATE = Number(process.env.PROF_CPU ?? 1);
const NET_MBIT = Number(process.env.PROF_NET ?? 0);
const NET_RTT = Number(process.env.PROF_RTT ?? 60);
const TABLET_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const out = { map: MAP, bots: BOTS, graphics: GRAPHICS, query: QUERY, device: DEVICE, cpu: CPU_RATE, ...(NET_MBIT > 0 ? { netMbit: NET_MBIT, rttMs: NET_RTT } : {}) };

// A port another session already serves would measure that session's build (docs/perf/2026-12-07-big-battles.md, step 2).
if (!process.env.PROF_URL && (await fetch(CLIENT).then(() => true, () => false))) {
  console.error(`match-profile: something already serves ${CLIENT}; set PROF_PORT to a free port`);
  process.exit(2);
}
const server = process.env.PROF_URL ? { pid: 0 } : spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    if (server.pid) process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));

async function waitForHttp(url) {
  for (let i = 0; i < 120; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await sleep(250);
  }
  throw new Error(`${url} did not come up`);
}

const mb = (b) => Math.round((b / 1048576) * 10) / 10;
const where = (cf) => `${cf.functionName || '(anonymous)'} ${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`;

/** The frame split: the game's own probe over `seconds`. */
async function split(page, seconds) {
  return page.evaluate(async (s) => {
    const p = window.__perf;
    p.keep = 0;
    p.use('profile', true);
    p.reset();
    const splats = window.__cs.view.splats?.stats;
    const s0 = splats ? { ...splats } : null;
    // The scene's meshes, materials and textures at the start and end, and blasts laid meanwhile (blastMarks.ts stats).
    const scene = window.__cs.view.scene;
    const byName = (list) => {
      const m = new Map();
      for (const x of list) {
        const k = (x.name || '(none)').replace(/[0-9]+/g, '#').slice(0, 48);
        m.set(k, (m.get(k) ?? 0) + 1);
      }
      return m;
    };
    const named0 = { materials: byName(scene.materials), textures: byName(scene.textures), meshes: byName(scene.meshes) };
    const grown = (k) => {
      const now = byName(scene[k]);
      return [...now].map(([n, c]) => [n, c - (named0[k].get(n) ?? 0)]).filter(([, d]) => d > 0).sort((a, b) => b[1] - a[1]).slice(0, 8);
    };
    const census = () => ({ meshes: scene.meshes.length, materials: scene.materials.length, textures: scene.textures.length, blasts: window.__cs.view.blastMarks?.stats.blasts ?? 0, blastMs: window.__cs.view.blastMarks?.stats.ms ?? 0 });
    const c0 = census();
    await new Promise((r) => setTimeout(r, s * 1000));
    const c1 = census();
    const f = p.frames.slice();
    // Splats built over the measure (game/splatDecals.ts stats): how many, and their build time (effects, JS).
    const built = s0 ? { built: splats.built - s0.built, skipped: splats.skipped - s0.skipped, ms: splats.ms - s0.ms, maxMs: splats.maxMs, lying: window.__cs.view.splats.count } : null;
    p.use('profile', false);
    const avg = (get) => f.reduce((a, x) => a + get(x), 0) / Math.max(1, f.length);
    const sys = ['avatars', 'anim', 'skin', 'fx', 'ragdoll', 'flames', 'hud', 'shadow', 'post', 'cull', 'hands'];
    const counts = ['animated', 'skinned', 'ragdolls', 'lasting', 'effects', 'built'];
    const dts = f.map((x) => x.dt).sort((a, b) => a - b);
    return {
      frames: f.length,
      frameMs: avg((x) => x.dt),
      frameP95: dts[Math.floor(dts.length * 0.95)] ?? 0,
      js: avg((x) => x.js),
      render: avg((x) => x.render),
      msg: avg((x) => x.msg),
      sim: avg((x) => x.sim),
      sys: Object.fromEntries(sys.map((k, i) => [k, avg((x) => x.sys[i])])),
      n: Object.fromEntries(counts.map((k, i) => [k, avg((x) => x.n[i])])),
      characters: window.__cs.view.avatars?.size ?? null,
      splats: built,
      scene: { start: c0, end: c1, grew: { materials: grown('materials'), textures: grown('textures'), meshes: grown('meshes') }, blastsLaid: c1.blasts - c0.blasts, blastMarkMs: Math.round((c1.blastMs - c0.blastMs) * 10) / 10 },
      // The match's host in this page (its worker): its tick and the bots' share, ms a tick (the latest second).
      host: (({ tickMsAvg, tickMsMax, aiMsAvg, lateTicks } = window.__cs.serverStats?.() ?? {}) => ({ tickMsAvg, tickMsMax, aiMsAvg, lateTicks }))(),
      draws: window.__cs.view.scene.getEngine()._drawCalls?.current ?? null,
      candidates: window.__cs.view.scene.getActiveMeshCandidates().length,
      meshes: window.__cs.view.scene.meshes.length,
    };
  }, seconds);
}

/** A CPU profile: the top functions by self time, and the collector's share. */
async function cpu(cdp, seconds) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
  await sleep(seconds * 1000);
  const { profile } = await cdp.send('Profiler.stop');
  if (RAW) writeFileSync(`${RAW}.cpuprofile`, JSON.stringify(profile));
  const dt = new Map();
  for (let i = 0; i < profile.samples.length; i++) dt.set(profile.samples[i], (dt.get(profile.samples[i]) ?? 0) + (profile.timeDeltas[i] ?? 0));
  const self = new Map();
  let total = 0;
  for (const n of profile.nodes) {
    const t = (dt.get(n.id) ?? 0) / 1000;
    total += t;
    const k = where(n.callFrame);
    self.set(k, (self.get(k) ?? 0) + t);
  }
  const ms = (k) => [...self].filter(([n]) => n.startsWith(k)).reduce((a, [, t]) => a + t, 0);
  return {
    seconds: total / 1000,
    gcMsPerS: ms('(garbage collector)') / (total / 1000),
    idleMsPerS: ms('(idle)') / (total / 1000),
    programMsPerS: ms('(program)') / (total / 1000),
    top: [...self].filter(([k]) => !k.startsWith('(idle)')).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, t]) => [k, Math.round((t / (total / 1000)) * 100) / 100]),
  };
}

/** Our own code (not Babylon, Rapier or another package): the chunk a frame's script came from. */
const ours = (cf) => !!cf.url && !/(babylon|rapier|vendor|peerjs|recast|node_modules)/i.test(cf.url.split('/').pop()) && !/^(\(|$)/.test(cf.functionName);

/** A sampling heap profile summed by the allocating function, by it and its caller, and by the first of our functions on its stack. */
function sumSampling(profile, seconds) {
  const self = new Map();
  const withCaller = new Map();
  const byOurs = new Map();
  /** Self function → (first of our functions → bytes), to tell which of ours a Babylon allocation serves. */
  const pairs = new Map();
  /** And the other way: first of our functions → (allocating function → bytes). */
  const reverse = new Map();
  let total = 0;
  const add = (m, k, b) => m.set(k, (m.get(k) ?? 0) + b);
  const walk = (n, stack) => {
    total += n.selfSize;
    if (n.selfSize) {
      const k = where(n.callFrame);
      add(self, k, n.selfSize);
      const parent = stack[stack.length - 1];
      add(withCaller, `${k}  <  ${parent ? where(parent.callFrame) : '-'}`, n.selfSize);
      const own = [...stack, n].reverse().find((f) => ours(f.callFrame));
      const ok = own ? where(own.callFrame) : '(no frame of ours)';
      add(byOurs, ok, n.selfSize);
      let pm = pairs.get(k);
      if (!pm) pairs.set(k, (pm = new Map()));
      add(pm, ok, n.selfSize);
      let rm = reverse.get(ok);
      if (!rm) reverse.set(ok, (rm = new Map()));
      add(rm, k, n.selfSize);
    }
    stack.push(n);
    for (const c of n.children) walk(c, stack);
    stack.pop();
  };
  walk(profile.head, []);
  const scale = (b) => (seconds ? mb(b / seconds) : mb(b));
  const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([name, b]) => [name, scale(b)]);
  const split = top(self, 12).map(([k]) => [k, top(pairs.get(k), 5)]);
  const ourSplit = top(byOurs, 12).map(([k]) => [k, top(reverse.get(k), 8)]);
  return { totalMB: mb(total), ...(seconds ? { mbPerS: scale(total) } : {}), top: top(self, 40), topWithCaller: top(withCaller, 30), byOurFunction: top(byOurs, 40), topByOurs: split, oursBySelf: ourSplit };
}

/** An allocation profile (garbage included): MB a second and the top allocating functions. */
async function alloc(cdp, seconds) {
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  await sleep(seconds * 1000);
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  if (RAW) writeFileSync(`${RAW}-alloc.heapprofile`, JSON.stringify(profile));
  return sumSampling(profile, seconds);
}

/**
 * Garbage collection on the page's main thread over `seconds` (a trace: devtools.timeline's MinorGC / MajorGC with
 * their pauses and heap sizes): how many, their ms a second, the longest, and how fast the heap grows between full
 * collections (the slope of the heap left after each scavenge: what survives into the old space, which a full
 * collection later has to clear: the owner's 315 ms stall of 2026-12-07 was one).
 */
async function gc(cdp, seconds) {
  const events = [];
  const onData = (p) => events.push(...p.value);
  cdp.on('Tracing.dataCollected', onData);
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-v8.gc', '__metadata'] } });
  const t0 = Date.now();
  await sleep(seconds * 1000);
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end');
  await done;
  cdp.off('Tracing.dataCollected', onData);
  const wall = (Date.now() - t0) / 1000;
  // The renderer's main thread (CrRendererMain) of the page's process.
  const main = events.find((e) => e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain');
  const onMain = (e) => main && e.pid === main.pid && e.tid === main.tid;
  const kinds = {};
  const afterMinor = [];
  for (const e of events) {
    if (!onMain(e) || e.ph !== 'X' || !/^(MinorGC|MajorGC)$/.test(e.name)) continue;
    const k = (kinds[e.name] ??= { count: 0, ms: 0, maxMs: 0, freedMB: 0 });
    const ms = (e.dur ?? 0) / 1000;
    k.count++;
    k.ms += ms;
    k.maxMs = Math.max(k.maxMs, ms);
    const before = e.args?.usedHeapSizeBefore;
    const after = e.args?.usedHeapSizeAfter;
    if (before !== undefined && after !== undefined) k.freedMB += (before - after) / 1048576;
    if (e.name === 'MinorGC' && after !== undefined) afterMinor.push([e.ts / 1e6, after / 1048576]);
  }
  // Old-space growth: the heap after each scavenge, a least-squares slope over the runs between full collections.
  let sxy = 0;
  let sxx = 0;
  let span = 0;
  let run = [];
  const flush = () => {
    if (run.length > 2) {
      const mx = run.reduce((a, [x]) => a + x, 0) / run.length;
      const my = run.reduce((a, [, y]) => a + y, 0) / run.length;
      for (const [x, y] of run) {
        sxy += (x - mx) * (y - my);
        sxx += (x - mx) ** 2;
      }
      span += run[run.length - 1][0] - run[0][0];
    }
    run = [];
  };
  for (const p of afterMinor) {
    if (run.length && p[1] < run[run.length - 1][1] - 20) flush();
    run.push(p);
  }
  flush();
  const r = (x) => Math.round(x * 100) / 100;
  const out = { seconds: r(wall) };
  for (const [k, v] of Object.entries(kinds)) out[k] = { count: v.count, msPerS: r(v.ms / wall), maxMs: r(v.maxMs), freedMBPerS: r(v.freedMB / wall) };
  out.oldGrowthMBPerS = sxx > 0 ? r(sxy / sxx) : null;
  out.oldGrowthSpanS = r(span);
  return out;
}

async function heap(page, cdp) {
  const before = await page.evaluate(() => ({ used: performance.memory?.usedJSHeapSize ?? -1, total: performance.memory?.totalJSHeapSize ?? -1 }));
  for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
  const after = await page.evaluate(() => ({ used: performance.memory?.usedJSHeapSize ?? -1, total: performance.memory?.totalJSHeapSize ?? -1 }));
  const engine = await page.evaluate(() => {
    const m = window.__memory?.sample?.() ?? {};
    const scene = window.__cs.view.scene;
    // CPU-side copies the engine keeps: vertex data of geometries, and textures' kept buffers.
    let vertexBytes = 0;
    let indexBytes = 0;
    let numberArrays = 0;
    const seen = new Set();
    /** Number-array vertex data by the name of the first mesh using it (digits as #). */
    const byOwner = new Map();
    for (const g of scene.geometries) {
      for (const vb of Object.values(g._vertexBuffers ?? {})) {
        const d = vb?._buffer?._data ?? vb?.getData?.();
        if (!d || seen.has(d)) continue;
        seen.add(d);
        if (Array.isArray(d)) {
          numberArrays += d.length * 8;
          const owner = (g.meshes?.[0]?.name ?? '(no mesh)').replace(/[0-9]+/g, '#').slice(0, 40);
          byOwner.set(owner, (byOwner.get(owner) ?? 0) + d.length * 8);
        }
        else vertexBytes += d.byteLength ?? 0;
      }
      const ix = g._indices;
      if (ix && !seen.has(ix)) {
        seen.add(ix);
        if (Array.isArray(ix)) numberArrays += ix.length * 8;
        else indexBytes += ix.byteLength ?? 0;
      }
    }
    let texBuffers = 0;
    for (const t of scene.getEngine().getLoadedTexturesCache()) {
      const b = t._buffer;
      if (b) texBuffers += b.byteLength ?? b.length ?? 0;
    }
    return { ...m, geometryVertexMB: vertexBytes / 1048576, geometryIndexMB: indexBytes / 1048576, geometryNumberArrayMB: numberArrays / 1048576, numberArraysByMesh: [...byOwner].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, b]) => [k, Math.round(b / 104857.6) / 10]), textureBufferMB: texBuffers / 1048576 };
  });
  const r = { usedBeforeGcMB: mb(before.used), usedAfterGcMB: mb(after.used), totalMB: mb(after.total), engine };
  return r;
}

/** Body programs linked after `t0`, each with the defines no body program before `t0` had (and lacks that they all had). */
function bodyProgramsAfter(ev, t0) {
  const links = ev.filter((e) => e.k === 'link' && e.body && e.defines);
  const before = links.filter((e) => e.t < t0).map((e) => new Set(e.defines.split(' ')));
  const seen = new Set(before.flatMap((d) => [...d]));
  return links
    .filter((e) => e.t >= t0)
    .map((e) => {
      const d = new Set(e.defines.split(' '));
      // The closest program from before: fewest defines apart.
      let best = null;
      for (const b of before) {
        const plus = [...d].filter((x) => !b.has(x));
        const minus = [...b].filter((x) => !d.has(x));
        if (!best || plus.length + minus.length < best.plus.length + best.minus.length) best = { plus, minus };
      }
      return { s: Math.round((e.t - t0) / 100) / 10, ms: Math.round(e.ms * 10) / 10, new: [...d].filter((x) => !seen.has(x)), closest: best };
    });
}

async function main() {
  await waitForHttp(CLIENT);
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'];
  const browser = await chromium.launch({ args, ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
  const [vw, vh] = (process.env.PROF_SIZE ?? '480x270').split('x').map(Number);
  const tablet = DEVICE === 'tablet';
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, ...(tablet ? { hasTouch: true, isMobile: false, userAgent: TABLET_UA, screen: { width: 1366, height: 1024 } } : {}) });
  // An iPad: touch points (Safari's desktop user agent is told apart by them); Auto render scale, as tablets default.
  if (tablet)
    await ctx.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 });
      try {
        localStorage.setItem('tiletrigger.renderScale', 'auto');
      } catch {}
    });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
      localStorage.setItem('tiletrigger.frameCap', '0');
    } catch {}
  }, GRAPHICS);
  if (POOL > 0) await ctx.addInitScript((n) => (globalThis.__bodyPoolTotal = n), POOL);
  if (STEPS.has('uploads')) await ctx.addInitScript(glUploadsInit);
  // PROF_NODRAW=1: from the measured seconds on, WebGL's draw calls return at once (counted in self.__noDraw.draws),
  // so SwiftShader draws nothing and the frame that is left is our script and the engine's own per-draw work: what a
  // draw costs on the page's thread, which a real card's machine pays too (docs/core-feel/2026-12-11-review.md).
  if (process.env.PROF_NODRAW)
    await ctx.addInitScript(() => {
      const st = (self.__noDraw = { on: false, draws: 0, frames: 0 });
      const tick = () => {
        if (st.on) st.frames++;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      for (const P of [self.WebGL2RenderingContext, self.WebGLRenderingContext]) {
        if (!P) continue;
        for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements', 'multiDrawElements']) {
          const orig = P.prototype[name];
          if (!orig) continue;
          P.prototype[name] = function (...a) {
            if (!st.on) return orig.apply(this, a);
            st.draws++;
          };
        }
      }
    });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  page.on('crash', () => {
    console.log('  PAGE CRASHED');
    stop();
    process.exit(3);
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  if (NET_MBIT > 0) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NET_RTT, downloadThroughput: (NET_MBIT * 1e6) / 8, uploadThroughput: (NET_MBIT * 1e6) / 8 });
  }
  if (CPU_RATE > 1) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });
    // The match worker (the host's sim and bots) throttled alike: attached through the page's session.
    out.workerThrottled = [];
    cdp.on('Target.attachedToTarget', async ({ sessionId, targetInfo }) => {
      const msg = (id, method, params = {}) => cdp.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(() => undefined);
      await msg(1, 'Emulation.setCPUThrottlingRate', { rate: CPU_RATE });
      await msg(2, 'Runtime.runIfWaitingForDebugger');
      out.workerThrottled.push(targetInfo.type);
    });
    cdp.on('Target.receivedMessageFromTarget', ({ message }) => {
      const m = JSON.parse(message);
      if (m.id === 1 && m.error) out.workerThrottleError = m.error.message;
    });
    await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: false });
  }
  // (A tablet: touch and tablet forced too, as a headless page's media queries can't say "no hover"; its screen is an
  // iPad's whatever the viewport, so a small viewport keeps SwiftShader's pixels cheap.)
  await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=${MODE}&bots=${BOTS}${DEVICE === 'tablet' ? '&touch=1&tablet=1' : ''}${QUERY}`);
  // What the heap holds, by where it was allocated: sampled from here to the end of the warm-up, live objects only.
  if (STEPS.has('live')) {
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 32768 });
  }
  const loadStart = Date.now();
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 600000, polling: 1000 });
  out.loadSeconds = Math.round((Date.now() - loadStart) / 100) / 10;
  const playT0 = await page.evaluate(() => performance.now());
  out.prewarmedAtGo = await page.evaluate(() => window.__cs?.view?.prewarmed ?? null);
  // Kept alive, turning a quarter turn a second (the crowd comes and goes from view, as in play).
  await page.evaluate(() => {
    const me = window.__match?.slots[window.__cs.slot];
    if (me) setInterval(() => (me.health = 100), 50);
    const t0 = performance.now();
    setInterval(() => {
      if (window.__cs.local?.state) window.__cs.input.yaw = ((performance.now() - t0) / 1000) * (Math.PI / 2);
    }, 16);
  });
  // (Roaming: put next to another living player every PROF_ROAM seconds, a different one each time.)
  if (ROAM > 0)
    await page.evaluate((every) => {
      let n = 0;
      const step = () =>
        window.__sim
          ?.eval(
            ((m, me, k) => {
              const others = m.combatants().filter((c) => c.alive && c !== me && !c.mount);
              const o = others[k % Math.max(1, others.length)];
              if (!o) return 0;
              const a = k * 2.4;
              const p = m.nav.closestPoint({ x: o.move.pos.x + Math.cos(a) * 5, y: o.move.pos.y, z: o.move.pos.z + Math.sin(a) * 5 }, { x: 4, y: 10, z: 4 });
              if (!p) return 0;
              me.move = { ...me.move, pos: { x: p.x, y: p.y + 0.05, z: p.z }, velY: 0, grounded: true };
              return 1;
            }).toString(),
            n++,
          )
          .catch(() => 0);
      setInterval(step, every * 1000);
    }, ROAM);
  // (A weapon given: the match's own switch to a better gun picked up holds it; given again every few seconds, as a
  // death hands back the loadout.)
  if (GIVE)
    await page.evaluate((id) => {
      const give = () => window.__give?.(id);
      give();
      setInterval(give, 3000);
    }, GIVE);
  // (The crowd armed: each bot holds one of PROF_ARM's weapons in turn, given again every 2 s, with ammo, from each spawn.)
  if (ARM.length)
    await page.evaluate((ids) => {
      const arm = () =>
        window.__sim
          ?.eval(
            ((m, _me, list) => {
              // (Splashes counted by weapon: what the armed crowd fired, read after the measure.)
              if (!self.__splashCount) {
                self.__splashCount = {};
                const explode = m.explode;
                m.explode = function (p, at) {
                  if (p.spec.splashRadius > 0) self.__splashCount[p.weapon] = (self.__splashCount[p.weapon] ?? 0) + 1;
                  return explode.call(this, p, at);
                };
              }
              // (The events the match sends, counted and sized as each guest gets them in its snapshots' JSON: all, and
              // the explode events alone.)
              if (!self.__evCount) {
                self.__evCount = { all: 0, allBytes: 0, explode: 0, explodeBytes: 0 };
                const note = m.noteCombat;
                m.noteCombat = function (events) {
                  for (const ev of events) {
                    const b = JSON.stringify(ev).length + 1;
                    self.__evCount.all++;
                    self.__evCount.allBytes += b;
                    if (ev.e === 'explode') {
                      self.__evCount.explode++;
                      self.__evCount.explodeBytes += b;
                    }
                  }
                  return note.call(this, events);
                };
              }
              let i = 0;
              for (const c of m.combatants()) if (c.kind === 'bot') m.holdOnSpawn(c, list[i++ % list.length]);
              return i;
            }).toString(),
            ids,
          )
          .catch(() => 0);
      void arm();
      setInterval(arm, 2000);
    }, ARM);
  await sleep(WARM * 1000);
  if (GIVE) out.held = await page.evaluate(() => [...(window.__cs?.view?.viewmodelPaths?.values() ?? [])]);
  if (STEPS.has('live')) {
    await cdp.send('HeapProfiler.collectGarbage');
    const { profile } = await cdp.send('HeapProfiler.stopSampling');
    if (RAW) writeFileSync(`${RAW}-live.heapprofile`, JSON.stringify(profile));
    out.live = sumSampling(profile, 0);
  }
  out.players = await page.evaluate(() => window.__match?.combatants().length ?? 0);
  const measureT0 = await page.evaluate(() => performance.now());
  if (process.env.PROF_NODRAW) {
    await page.evaluate(() => (self.__noDraw.on = true));
    await sleep(3000);
    await page.evaluate(() => ((self.__noDraw.draws = 0), (self.__noDraw.frames = 0), (self.__noDraw.t0 = performance.now())));
  }
  if (STEPS.has('uploads') && ![...STEPS].some((k) => ['census', 'split', 'cpu', 'alloc', 'gc'].includes(k))) await sleep(SECONDS * 1000);
  const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const t0 = Date.now();
  const pool = () => page.evaluate(() => ({ ...(window.__bodyPool ?? {}), corpses: window.__cs?.view?.corpses?.length ?? -1, pooled: window.__cs?.view?.pooled?.size ?? -1 }));
  const b0 = await pool();
  if (STEPS.has('census')) {
    const samples = [];
    const end = Date.now() + SECONDS * 1000;
    while (Date.now() < end) {
      samples.push(
        await page.evaluate(() => {
          const v = window.__cs.view;
          const eye = v.scene.activeCamera?.globalPosition;
          const d = [];
          if (eye) for (const [slot, a] of v.avatars) if (a.anim && !a.culled && !a.hiddenSelf && a.wasAlive) d.push({ slot, dist: Math.hypot(a.root.position.x - eye.x, a.root.position.z - eye.z) });
          return { dt: 250, fov: v.scene.activeCamera?.fov ?? 1.35, d };
        }),
      );
      await sleep(250);
    }
    const file = `${process.env.TMPDIR ?? '/tmp'}/anim-census-${process.pid}.json`;
    writeFileSync(file, JSON.stringify({ samples }));
    const script = new URL('./anim-census.mjs', import.meta.url).pathname;
    out.census = JSON.parse(execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', script, file], { encoding: 'utf8' }));
  }
  const splashes = () => (ARM.length ? page.evaluate(() => window.__sim.eval(((m) => ({ ...self.__splashCount, '#events': { ...self.__evCount, merged: m.splashThin?.merged ?? 0 } })).toString())) : null);
  const sp0 = await splashes();
  if (STEPS.has('split')) out.split = await split(page, SECONDS);
  const sp1 = await splashes();
  if (sp0 && sp1) {
    const per = (a, b) => Math.round(((a - (b ?? 0)) / SECONDS) * 10) / 10;
    const e0 = sp0['#events'] ?? {};
    const e1 = sp1['#events'] ?? {};
    delete sp0['#events'];
    delete sp1['#events'];
    out.splashesPerS = Object.fromEntries(Object.entries(sp1).map(([w, n]) => [w, per(n, sp0[w])]));
    // What every guest would get a second: events and their JSON bytes, all and the explode events alone.
    out.eventsPerS = { all: per(e1.all ?? 0, e0.all), allBytes: per(e1.allBytes ?? 0, e0.allBytes), explode: per(e1.explode ?? 0, e0.explode), explodeBytes: per(e1.explodeBytes ?? 0, e0.explodeBytes), splashesMerged: per(e1.merged ?? 0, e0.merged) };
  }
  if (STEPS.has('cpu')) out.cpu = await cpu(cdp, SECONDS);
  if (process.env.PROF_NODRAW) {
    out.noDraw = await page.evaluate(() => ({ draws: self.__noDraw.draws, frames: self.__noDraw.frames, seconds: (performance.now() - self.__noDraw.t0) / 1000 }));
    console.log(`  no-draw: ${out.noDraw.frames} frames in ${out.noDraw.seconds.toFixed(1)} s (${(out.noDraw.frames / out.noDraw.seconds).toFixed(1)} fps, ${((out.noDraw.seconds * 1000) / Math.max(1, out.noDraw.frames)).toFixed(2)} ms a frame), ${(out.noDraw.draws / Math.max(1, out.noDraw.frames)).toFixed(0)} draw calls a frame`);
  }
  if (STEPS.has('alloc')) out.alloc = await alloc(cdp, SECONDS);
  if (STEPS.has('gc')) out.gc = await gc(cdp, SECONDS);
  const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const wall = (Date.now() - t0) / 1000;
  const b1 = await pool();
  const d = (k) => (b1[k] ?? 0) - (b0[k] ?? 0);
  const respawns = d('built') + d('reused');
  out.bodies = { seconds: Math.round(wall), built: d('built'), reused: d('reused'), kept: d('kept'), evicted: d('evicted'), refused: d('refused'), reuseShare: respawns ? Math.round((d('reused') / respawns) * 100) / 100 : null, size: b1.size, pooledAtEnd: b1.pooled, corpsesAtEnd: b1.corpses };
  out.metrics = { scriptMsPerS: ((m1.ScriptDuration - m0.ScriptDuration) * 1000) / wall, taskMsPerS: ((m1.TaskDuration - m0.TaskDuration) * 1000) / wall, heapUsedMB: mb(m1.JSHeapUsedSize), heapTotalMB: mb(m1.JSHeapTotalSize) };
  if (STEPS.has('uploads')) {
    const t1 = await page.evaluate(() => performance.now());
    const ev = (await readEvents(page)).map((e) => ({ ...e, owner: e.k === 'compile' || e.k === 'link' || e.k === 'wait' ? undefined : uploadOwner(e.label) }));
    out.uploads = { load: summarise(ev, 0, playT0), firstPlay: summarise(ev, playT0, measureT0), measure: summarise(ev, measureT0, t1), play: summarise(ev, playT0, t1) };
    // (PROF_UPLOADS_RAW=<file>: every character upload and body shader build, seconds from Go, for a closer look.)
    if (process.env.PROF_UPLOADS_RAW) writeFileSync(process.env.PROF_UPLOADS_RAW, JSON.stringify(ev.filter((e) => /^character/.test(e.owner ?? '') || e.body || e.k === 'wait').map((e) => ({ s: Math.round((e.t - playT0) / 10) / 100, f: e.f, k: e.k, ms: Math.round(e.ms * 100) / 100, level: e.level, w: e.w, label: e.label, body: e.body, defines: e.defines }))));
    // The body programs built after Go, each with the defines it has that no program built before Go had (which lights,
    // which reflection): what the warm-up missed (docs/perf/2026-12-10-char-warmup.md, "Step 2").
    out.bodyProgramsAfterGo = bodyProgramsAfter(ev, playT0);
    // Every body's lights now: its meshes' light sources (Babylon's per-mesh list, in the order the shader numbers them).
    out.bodyLights = await page.evaluate(() => {
      const scene = window.__cs?.view?.scene;
      if (!scene) return null;
      const sets = {};
      for (const m of scene.meshes) {
        if (!m.skeleton || !m.isEnabled() || !m.material) continue;
        const k = `${m.material.getClassName()} max${m.material.maxSimultaneousLights ?? '-'} ${(m.lightSources ?? []).map((l) => `${l.getClassName().replace(/Light(Container)?$/, '')}`).join(',')} env:${!!scene.environmentTexture}`;
        sets[k] = (sets[k] ?? 0) + 1;
      }
      return sets;
    });
    out.charTextures = await page.evaluate(() => window.__charTextures?.() ?? null);
    out.prewarmed = await page.evaluate(() => window.__cs?.view?.prewarmed ?? null);
    out.avatars = await page.evaluate(() => window.__cs?.view?.avatars?.size ?? null);
    // Textures on the card (the readout's real bytes), and characters' own (compressed maps at about a byte a texel).
    out.gpuTextures = await page.evaluate(() => {
      const e = window.__cs?.view?.scene?.getEngine();
      if (!e) return null;
      const s = window.__memory?.sample?.();
      let n = 0;
      let bytes = 0;
      const sizes = {};
      for (const t of e.getLoadedTexturesCache()) {
        if (!/\/characters\//.test(t.url ?? '')) continue;
        n++;
        const px = t.width * t.height * (t.generateMipMaps || t._lodGenerationScale !== undefined ? 4 / 3 : 1);
        bytes += px * (t.format >= 0x83f0 || t._compression ? 1 : 4);
        sizes[t.width] = (sizes[t.width] ?? 0) + 1;
      }
      return { count: s?.gpuTextures ?? null, mb: s?.gpuTextureMB ?? null, characterMaps: n, characterMB: Math.round(bytes / 104857.6) / 10, characterSizes: sizes };
    });
  }
  if (STEPS.has('heap')) out.heap = await heap(page, cdp);
  await browser.close();
  console.log(JSON.stringify(out, null, 1));
  if (process.env.PROF_JSON) writeFileSync(process.env.PROF_JSON, JSON.stringify(out, null, 1));
}

try {
  await main();
} finally {
  stop();
}
