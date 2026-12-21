// Time to visible body (GPT MASTER.md, "Safari on Mac", next check): St. Jasper's local TDM, one human, 63 bots, High,
// one view. Per avatar instance: when it stands (capsule), pool hit, when its files are in, when its body arrives
// (queue + build after the files), capsule frames on screen. Cold (a fresh context) then warm (a reload in it).
//   node tvb.mjs <repo dir> <label> [throttle: none|net] [runs]
// (The perf session's time-to-visible-body probe; with TVB_FIXTURE=<glb> the first TVB_FIXTURE_N (12) gun models are served
// as that file, the KTX2 probe's fixture, so the loader's non-character KTX2 path runs beside the characters.)
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const [dir, LABEL, THROTTLE = 'none', RUNS = '1'] = process.argv.slice(2);
const MAP = process.env.TVB_MAP ?? 'st_johns', BOTS = process.env.TVB_BOTS ?? '63', PLAY_S = Number(process.env.TVB_PLAY_S ?? 90);
const PORT = String(4900 + Math.floor(Math.random() * 90));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { cwd: dir, stdio: 'ignore', detached: true });
const kill = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', kill);
for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}`)).ok) break; } catch {} await sleep(500); }
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });

const tracker = () => {
  try { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); } catch {}
  const rec = (window.__tvb = { list: [], playAt: null, warmAt: null, frames: 0, wrapped: null, open: new Map() });
  const tick = () => {
    const cs = window.__cs, v = cs?.view;
    const now = performance.now();
    if (v?.avatars && v.characters) {
      const lib = v.characters;
      if (!lib.__tvbWrapped) {
        lib.__tvbWrapped = true;
        rec.wrapped = now;
        const orig = lib.create.bind(lib);
        lib.create = (spec, name, alive) => {
          const o = { name, t: performance.now(), files: null };
          rec.open.set(name, o);
          // The same files the build waits for (cached promises): when they're all in.
          if (!spec.armsOnly) Promise.resolve(lib.preload(spec)).then(() => (o.files = performance.now()));
          return orig(spec, name, alive);
        };
      }
      rec.frames++;
      if (rec.playAt === null && cs.phase?.() === 'playing') rec.playAt = now;
      if (rec.warmAt === null && v.prewarmed) { rec.warmAt = now; rec.warmMs = v.prewarmed.ms ?? null; }
      const planes = v.scene.frustumPlanes;
      for (const a of v.avatars.values()) {
        if (a.slot === cs.slot) continue;
        let o = a.__tvb;
        if (!o) {
          const c = rec.open.get(`char_${a.slot}`);
          o = a.__tvb = { slot: a.slot, seenF: rec.frames, bodyF: null, filesF: null, seen: now, key: a.specKey, body: null, pool: false, files: null, createAt: c && c.t >= now - 50 ? c.t : null, c, capFrames: 0, capInView: 0, alive: !!a.alive };
          rec.list.push(o);
        }
        if (o.body === null) {
          if (o.c && o.files === null && o.c.files !== null) { o.files = o.c.files; o.filesF = rec.frames; }
          if (a.anim) { o.body = a.bodyAt ?? now; o.bodyF = rec.frames; o.pool = !!a.fromPool; if (o.c?.files) o.files = o.c.files; }
          else if (a.placeholder?.isEnabled() && a.root.isEnabled()) {
            o.capFrames++;
            if (planes && a.placeholder.isInFrustum(planes)) o.capInView++;
          }
        }
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const summarise = (out, label, run, phase) => {
  const L = out.list.map((o) => ({ ...o, c: undefined }));
  const built = L.filter((o) => !o.pool);
  const end = out.playAt + PLAY_S * 1000;
  const cap = built.map((o) => (o.body ?? end) - o.seen).sort((a, b) => a - b);
  const q = (arr, p) => (arr.length ? Math.round(arr[Math.min(arr.length - 1, Math.floor(p * arr.length))]) : null);
  const filesWait = built.filter((o) => o.files !== null).map((o) => o.files - o.seen).sort((a, b) => a - b);
  const afterFiles = built.filter((o) => o.files !== null && o.body !== null).map((o) => o.body - Math.max(o.files, o.seen)).sort((a, b) => a - b);
  const inView = L.filter((o) => o.capInView > 0);
  const capView = inView.map((o) => o.capInView).sort((a, b) => a - b);
  const byPlay = (o) => (o.seen < out.playAt ? 'beforePlay' : 'inPlay');
  return {
    label, run, phase, throttle: THROTTLE,
    playS: +(out.playAt / 1000).toFixed(1), warmS: out.warmAt ? +(out.warmAt / 1000).toFixed(1) : null,
    instances: L.length, built: built.length, pooled: L.length - built.length,
    standBeforePlay: L.filter((o) => byPlay(o) === 'beforePlay').length,
    capsuleMs: { p50: q(cap, 0.5), p95: q(cap, 0.95), max: q(cap, 1) },
    filesMs: { p50: q(filesWait, 0.5), p95: q(filesWait, 0.95), max: q(filesWait, 1) },
    queueBuildMs: { p50: q(afterFiles, 0.5), p95: q(afterFiles, 0.95), max: q(afterFiles, 1) },
    noBodyAtEnd: built.filter((o) => o.body === null).length,
    capsulesStillAtPlayStart: L.filter((o) => o.seen < out.playAt && (o.body ?? Infinity) > out.playAt).length,
    lastBodyAfterPlayS: built.length ? +((Math.max(...built.map((o) => o.body ?? end)) - out.playAt) / 1000).toFixed(1) : null,
    capsuleOnScreen: { avatars: inView.length, frames: capView.reduce((s, x) => s + x, 0), p50: q(capView, 0.5), p95: q(capView, 0.95), max: q(capView, 1) },
    frames: out.frames,
    fps: +(out.frames / ((out.playAt + PLAY_S * 1000 - out.list.reduce((m, o) => Math.min(m, o.seen), Infinity)) / 1000)).toFixed(2),
    capsuleFrames: (() => { const f = built.filter((o) => o.bodyF !== null).map((o) => o.bodyF - o.seenF).sort((a, b) => a - b); return { p50: q(f, 0.5), p95: q(f, 0.95), max: q(f, 1), n: f.length }; })(),
    warmBeforePlay: out.warmAt !== null && out.warmAt <= out.playAt,
    // The warm-up's own length (the perf recorder's warmUp.ms: view.prewarmed.ms).
    warmMs: out.warmMs ?? null,
  };
};

for (let r = 0; r < Number(RUNS); r++) {
  const ctx = await browser.newContext({ viewport: { width: Number(process.env.TVB_W ?? 480), height: Number(process.env.TVB_H ?? 270) }, serviceWorkers: 'block' });
  await ctx.addInitScript(tracker);
  if (process.env.TVB_FIXTURE) {
    const body = (await import('node:fs')).readFileSync(process.env.TVB_FIXTURE);
    const routed = new Set();
    await ctx.route(/\/models\/guns\/[^?#]+\.glb/, (route) => {
      const u = route.request().url();
      if (routed.has(u) || routed.size < Number(process.env.TVB_FIXTURE_N ?? 12)) { routed.add(u); return route.fulfill({ body, contentType: 'model/gltf-binary' }); }
      return route.continue();
    });
  }
  const page = await ctx.newPage();
  if (THROTTLE === 'net') {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 30, downloadThroughput: 5_000_000, uploadThroughput: 1_000_000 });
  }
  for (const phase of ['cold', 'warm']) {
    if (phase === 'cold') await page.goto(`http://127.0.0.1:${PORT}/?offline=${MAP}&gamemode=core.tdm&bots=${BOTS}`);
    else await page.reload();
    await page.waitForFunction(() => window.__tvb?.playAt !== null, null, { timeout: 900000, polling: 500 });
    await page.waitForFunction((s) => performance.now() - window.__tvb.playAt > s * 1000, PLAY_S, { timeout: 900000, polling: 1000 });
    const out = await page.evaluate(() => {
      const r = window.__tvb;
      return { playAt: r.playAt, warmAt: r.warmAt, warmMs: r.warmMs ?? null, frames: r.frames, wrapped: r.wrapped, list: r.list.map((o) => ({ ...o, c: undefined })) };
    });
    console.log(JSON.stringify(summarise(out, LABEL, r, phase)));
    console.log('DETAIL ' + JSON.stringify({ label: LABEL, run: r, phase, playAt: Math.round(out.playAt), wrapped: Math.round(out.wrapped ?? -1), list: out.list.map((o) => [o.slot, Math.round(o.seen), o.files === null ? null : Math.round(o.files), o.body === null ? null : Math.round(o.body), o.pool ? 1 : 0, o.capFrames, o.capInView, (o.key ?? '').slice(0, 32)]) }));
  }
  await ctx.close();
}
await browser.close();
kill();
process.exit(0);
