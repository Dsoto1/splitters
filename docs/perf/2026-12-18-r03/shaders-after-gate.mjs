// Shader programs first built after the loading gate (R03/R04 suspect 1), in a full bot match.
// Wraps the engine's createEffect once the match is in play: every effect whose key the engine hasn't built yet is
// recorded with the second it came, its shader names, its defines, the stack that asked for it, and when it became
// ready (Chromium links in parallel here, so linkProgram reads 0 ms: this is a count, not a time; a Mac's cost is
// what the owner's capture measures).
//
//   node docs/perf/2026-12-18-r03/shaders-after-gate.mjs   (from the repo root, after
//     `cd packages/client && pnpm exec vite build --minify false --outDir dist-prof`: readable stacks)
//   SG_WAITWARM=1  the start gate waits for the whole warm-up (its 20 s and 25 s caps stretched), as a fast GPU does
//   SG_MAP=st_johns SG_BOTS=16 SG_MODE=core.tdm SG_SECONDS=120 SG_GRAPHICS=high SG_JSON=<file> SG_FIRE=1
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.SG_PORT ?? '4893';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.SG_MAP ?? 'st_johns';
const BOTS = Number(process.env.SG_BOTS ?? 16);
const MODE = process.env.SG_MODE ?? 'core.tdm';
const SECONDS = Number(process.env.SG_SECONDS ?? 120);
const GRAPHICS = process.env.SG_GRAPHICS ?? 'high';
const QUERY = process.env.SG_QUERY ?? '';
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', 'dist-prof', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));

for (let i = 0; i < 120; i++) {
  try {
    if ((await fetch(CLIENT)).ok) break;
  } catch {}
  await sleep(500);
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
await ctx.addInitScript((g) => {
  try {
    localStorage.setItem('tiletrigger.graphics', g);
    localStorage.setItem('cs.mapVote', '0');
    localStorage.setItem('tiletrigger.frameCap', '0');
  } catch {}
}, GRAPHICS);
// Every program linked, from the page's start: the time the link call took (synchronous where the browser has no
// parallel compile), so the gate's own builds can be told from play's.
await ctx.addInitScript(() => {
  const g = (self.__links = []);
  for (const P of [self.WebGL2RenderingContext, self.WebGLRenderingContext]) {
    if (!P) continue;
    const orig = P.prototype.linkProgram;
    P.prototype.linkProgram = function (p) {
      const t = performance.now();
      const r = orig.call(this, p);
      g.push({ t, ms: performance.now() - t });
      return r;
    };
  }
});
// SG_WAITWARM=1: the start gate's caps (20 s for the files, 25 s overall: session.prepareMatch) stretched, so the gate
// waits for the whole warm-up as it does on a GPU that finishes it in time (SwiftShader takes a minute).
if (process.env.SG_WAITWARM)
  await ctx.addInitScript(() => {
    const st = self.setTimeout;
    self.setTimeout = function (fn, ms, ...a) {
      return st.call(this, fn, ms === 25000 || ms === 20000 ? 900000 : ms, ...a);
    };
  });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
const t0 = Date.now();
await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=${MODE}&bots=${BOTS}${QUERY}`);
await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
const loadS = Math.round((Date.now() - t0) / 1000);
const atGate = await page.evaluate(() => {
  const engine = window.__cs.view.scene.getEngine();
  const fx = engine._compiledEffects;
  const st = (window.__sg = { t0: performance.now(), made: [], keysAtGate: Object.keys(fx).length, gateKeys: Object.keys(fx), links0: window.__links.length });
  const orig = engine.createEffect.bind(engine);
  engine.createEffect = function (baseName, opts, ...rest) {
    const before = new Set(Object.keys(fx));
    const e = orig(baseName, opts, ...rest);
    const key = e?._key ?? Object.keys(fx).find((k) => !before.has(k));
    if (key && !before.has(key)) {
      const stack = (new Error().stack ?? '').split('\n').slice(2, 14).map((l) => l.trim().replace(/^at /, '').replace(/\(http[^)]*\/assets\//, '(').replace(/:\d+:\d+\)$/, ')'));
      const rec = { t: performance.now() - st.t0, frame: window.__sgFrame ?? 0, name: typeof baseName === 'string' ? baseName : JSON.stringify(baseName).slice(0, 80), key: key.slice(0, 600), stack, readyAt: null };
      st.made.push(rec);
      // Who uses it: meshes whose sub-meshes draw with it (any pass: main, shadow, depth), or a material holding it.
      const users = () => {
        const out = new Set();
        for (const m of window.__cs.view.scene.meshes) {
          for (const sm of m.subMeshes ?? []) {
            const ws = sm._drawWrappers ?? [];
            for (const w of ws) if (w?.effect === e) out.add(`${m.name}|${sm.getMaterial?.()?.name ?? m.material?.name ?? '-'}`);
          }
          if (out.size > 6) break;
        }
        for (const mt of window.__cs.view.scene.materials) if (mt._drawWrapper?.effect === e) out.add(`material ${mt.name}`);
        return [...out].slice(0, 6);
      };
      // The defines it differs by from the nearest program of the same shaders at the gate.
      const [shaders, defs = ''] = key.split('@');
      const mine = new Set(defs.split('\n').map((x) => x.trim()).filter(Boolean));
      let best = null;
      for (const k of st.gateKeys) {
        const [s2, d2 = ''] = k.split('@');
        if (s2 !== shaders) continue;
        const theirs = new Set(d2.split('\n').map((x) => x.trim()).filter(Boolean));
        const plus = [...mine].filter((x) => !theirs.has(x));
        const minus = [...theirs].filter((x) => !mine.has(x));
        if (!best || plus.length + minus.length < best.plus.length + best.minus.length) best = { plus, minus };
      }
      rec.shaders = shaders;
      rec.closest = best;
      let tries = 0;
      const poll = () => {
        if (!rec.users?.length) rec.users = users();
        if (e.isReady() && rec.readyAt == null) rec.readyAt = performance.now() - st.t0;
        if ((rec.readyAt == null || !rec.users.length) && ++tries < 120) requestAnimationFrame(poll);
      };
      requestAnimationFrame(poll);
    }
    return e;
  };
  let f = 0;
  st.warmDoneAt = window.__cs.view.prewarmed ? 0 : null;
  const tick = () => {
    window.__sgFrame = ++f;
    if (st.warmDoneAt == null && window.__cs.view.prewarmed) st.warmDoneAt = performance.now() - st.t0;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  // Kept alive and turning a quarter turn a second, as match-profile does: the fight comes and goes from view.
  const me = window.__match?.slots[window.__cs.slot];
  if (me) setInterval(() => (me.health = 100), 50);
  const a0 = performance.now();
  setInterval(() => {
    if (window.__cs.local?.state) window.__cs.input.yaw = ((performance.now() - a0) / 1000) * (Math.PI / 2);
  }, 16);
  const skinned = Object.keys(fx).filter((k) => /NUM_BONE_INFLUENCERS [1-9]/.test(k));
  return { keys: st.keysAtGate, prewarmed: window.__cs.view.prewarmed, skinnedAtGate: skinned.length, skinnedNames: skinned.map((k) => k.split('@')[0]) };
});
console.log(`skinned programs at the gate: ${atGate.skinnedAtGate} ${JSON.stringify(atGate.skinnedNames)}`);
console.log(`${MAP}: in play after ${loadS} s; ${atGate.keys} programs at the gate; prewarmed ${JSON.stringify(atGate.prewarmed)}`);
// Firing our own weapon now and then (own muzzle, tracers, impacts), as a player does.
let firing = null;
if (process.env.SG_FIRE) {
  await page.mouse.move(240, 135);
  firing = (async () => {
    for (;;) {
      await page.mouse.down().catch(() => {});
      await sleep(500);
      await page.mouse.up().catch(() => {});
      await sleep(900);
    }
  })();
}
for (let s = 10; s <= SECONDS; s += 10) {
  await sleep(10000);
  const n = await page.evaluate(() => window.__sg.made.length);
  console.log(`  ${s} s: ${n} new programs`);
}
const res = await page.evaluate(() => {
  const st = window.__sg;
  const links = window.__links.slice(st.links0).map((l) => ({ t: l.t - st.t0, ms: l.ms }));
  return { made: st.made, links, phase: window.__cs.phase(), seconds: (performance.now() - st.t0) / 1000, prewarmedEnd: window.__cs.view.prewarmed, warmDoneAt: st.warmDoneAt };
});
const out = { map: MAP, bots: BOTS, mode: MODE, graphics: GRAPHICS, loadS, atGate, ...res };
if (process.env.SG_JSON) writeFileSync(process.env.SG_JSON, JSON.stringify(out, null, 1));
console.log(`${MAP}: ${res.made.length} programs first built after the gate in ${Math.round(res.seconds)} s (phase ${res.phase}); ${res.links.length} links, ${Math.round(res.links.reduce((a, l) => a + l.ms, 0))} ms in linkProgram`);
console.log(`  warm-up done ${res.warmDoneAt == null ? 'never' : (res.warmDoneAt / 1000).toFixed(1) + ' s'} after play began; after it: ${res.made.filter((m) => res.warmDoneAt != null && m.t > res.warmDoneAt).length}`);
console.log(`  prewarmed at the end: ${JSON.stringify(res.prewarmedEnd)}`);
for (const m of res.made) console.log(`  ${(m.t / 1000).toFixed(1)} s  ${m.name}  users ${JSON.stringify(m.users)}  ${m.closest ? `+${JSON.stringify(m.closest.plus)} -${JSON.stringify(m.closest.minus)}` : 'no program of these shaders at the gate'}  ${m.stack.slice(0, 3).join(' < ')}`);
await browser.close();
stop();
process.exit(0);
