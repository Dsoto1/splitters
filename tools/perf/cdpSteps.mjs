// The CPU, allocation and garbage-collection steps of a perf run, over a page's CDP session (shared by
// tools/perf/match-profile.mjs and client-perf.mjs's PERF_SEATS mode; moved out of match-profile.mjs unchanged).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

export const mb = (b) => Math.round((b / 1048576) * 10) / 10;

/**
 * Source maps for a build made with `vite build --sourcemap` (PERF_SOURCEMAPS=<the build's folder>): a profile's
 * minified frames are then named by their source file, line and enclosing function (`render view-….js:1` becomes
 * `render <- foo.ts:123 (bar)`). Without it, frames read as before.
 */
let maps = null;
export function useSourceMaps(dir) {
  if (!dir) return;
  const req = createRequire(import.meta.url);
  let SourceMapConsumer;
  try {
    // A dependency of Vite's, so not hoisted: pnpm's own store, else wherever Node finds it.
    const store = join(process.cwd(), 'node_modules/.pnpm');
    const hit = existsSync(store) && readdirSync(store).find((d) => d.startsWith('source-map-js@'));
    ({ SourceMapConsumer } = req(hit ? join(store, hit, 'node_modules/source-map-js') : 'source-map-js'));
  } catch {
    console.log('  (PERF_SOURCEMAPS: source-map-js not found; frames stay minified)');
    return;
  }
  const cache = new Map();
  maps = (url) => {
    const file = (url || '').split('?')[0].split('/').pop();
    if (!file) return null;
    if (!cache.has(file)) {
      const p = join(dir, 'assets', `${file}.map`);
      cache.set(file, existsSync(p) ? new SourceMapConsumer(JSON.parse(readFileSync(p, 'utf8'))) : null);
    }
    return cache.get(file);
  };
}
const shortSource = (s) => s.replace(/^(\.\.\/)+/, '/').replace(/^.*?\/(packages|node_modules)\//, '$1/').replace(/^packages\/(client|shared)\/src\//, '$1:');
export const where = (cf) => {
  const name = cf.functionName || '(anonymous)';
  const m = maps?.(cf.url);
  if (m) {
    const o = m.originalPositionFor({ line: cf.lineNumber + 1, column: cf.columnNumber });
    if (o.source) return `${name} <- ${shortSource(o.source)}:${o.line}${o.name ? ` (${o.name})` : ''}`;
  }
  return `${name} ${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`;
};

/** A CPU profile: the top functions by self time, and the collector's share. */
export async function cpu(cdp, seconds, raw) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
  await sleep(seconds * 1000);
  const { profile } = await cdp.send('Profiler.stop');
  if (raw) writeFileSync(`${raw}.cpuprofile`, JSON.stringify(profile));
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
export const ours = (cf) => !!cf.url && !/(babylon|rapier|vendor|peerjs|recast|node_modules)/i.test(cf.url.split('/').pop()) && !/^(\(|$)/.test(cf.functionName);

/** A sampling heap profile summed by the allocating function, by it and its caller, and by the first of our functions on its stack. */
export function sumSampling(profile, seconds) {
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

/**
 * An allocation profile (garbage included): MB a second and the top allocating functions. With `survivors`, only what
 * outlived the scavenges (objects a minor collection freed are left out; those a full collection freed stay in): what
 * is promoted to the old space and fills it between full collections, by the function that allocated it.
 */
export async function alloc(cdp, seconds, raw, survivors = false) {
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: !survivors });
  await sleep(seconds * 1000);
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  if (raw) writeFileSync(`${raw}-${survivors ? 'survivors' : 'alloc'}.heapprofile`, JSON.stringify(profile));
  return sumSampling(profile, seconds);
}

/**
 * Garbage collection on the page's main thread over `seconds` (a trace: devtools.timeline's MinorGC / MajorGC with
 * their pauses and heap sizes): how many, their ms a second, the longest, and how fast the heap grows between full
 * collections (the slope of the heap left after each scavenge: what survives into the old space, which a full
 * collection later has to clear: the owner's 315 ms stall of 2026-12-07 was one).
 */
export async function gc(cdp, seconds) {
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
