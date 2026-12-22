// WARM-CLOUD evidence (perf session, 2026-12-21; GPT's request): programs really compiled twice, once without and once with
// the cloud shadow. Read from the shader sources given to WebGL from the page's start, so nothing depends on the engine's
// own cache. A pair: the same shaders and defines but for the plugin's (CLOUDSHADOW, CLOUDSUN, CLOUDSKY).
// After the warm-up: a bot takes a look the match never loaded (a late model load, then a clone), a second bot takes the
// same one (a clone only), and the player fires (hole, puff and splat looks). Each pair names its material and how that was
// made: cloned, or new (with the stack's function names).
//   node cloud-dupes.mjs <map> <quality> <json>     from a worktree root with a build; software rendering
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const [MAP, Q, OUT] = process.argv.slice(2);
const PORT = String(4700 + Math.floor(Math.random() * 90));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${PORT}`).then((r) => r.ok, () => false)); i++) await sleep(250);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM });
const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
await ctx.addInitScript((q) => {
  localStorage.setItem('tiletrigger.graphics', q);
  localStorage.setItem('cs.mapVote', '0');
  localStorage.setItem('tiletrigger.sim', 'main');
  localStorage.setItem('tiletrigger.frameCap', '0');
  const P = WebGL2RenderingContext.prototype, src = new WeakMap(), of = new WeakMap();
  const progs = (self.__progs = []);
  const ss = P.shaderSource, at = P.attachShader, ln = P.linkProgram;
  P.shaderSource = function (s, t) { src.set(s, t); return ss.call(this, s, t); };
  P.attachShader = function (p, s) { (of.get(p) ?? of.set(p, []).get(p)).push(s); return at.call(this, p, s); };
  P.linkProgram = function (p) {
    const text = (of.get(p) ?? []).map((s) => src.get(s) ?? '').join('\n');
    const defs = [...new Set(text.split('\n').filter((l) => /^\s*#define /.test(l)).map((l) => l.trim()))];
    const rec = { t: performance.now(), p, defs, asked: [] };
    progs.push(rec);
    // Who asked for it, looked up now and over the next frames (a first program is replaced soon after).
    const look = () => {
      const scene = self.__cs?.view?.scene;
      if (!scene || rec.asked.length) return;
      for (const m of scene.meshes) for (const sm of m.subMeshes ?? []) for (const w of sm._drawWrappers ?? []) if (w?.effect?.getPipelineContext?.()?.program === p && rec.asked.length < 3) {
        const mt = sm.getMaterial?.() ?? m.material;
        rec.asked.push({ material: mt?.name, mesh: m.name, born: self.__born?.get(mt) ?? null });
      }
    };
    queueMicrotask(look); let n = 0; const f = () => { look(); if (++n < 5) requestAnimationFrame(f); }; requestAnimationFrame(f);
    return ln.call(this, p);
  };
  // Materials' birth: wrapped as the match's scene is published, before play.
  let cs;
  Object.defineProperty(window, '__cs', { configurable: true, get: () => cs, set: (v) => {
    cs = v;
    const scene = v.view.scene;
    if (scene.__cqWrapped) return;
    scene.__cqWrapped = true;
    self.__born = new WeakMap();
    let cloning = 0;
    const add = scene.addMaterial.bind(scene);
    scene.addMaterial = (m) => { self.__born.set(m, { t: Math.round(performance.now()), how: cloning ? 'clone' : 'new', stack: (new Error().stack ?? '').split('\n').slice(2, 12).map((l) => l.trim().replace(/^at /, '').replace(/\(?http[^)]*\/assets\//, '(').replace(/:\d+:\d+\)?$/, ')')) }); return add(m); };
    for (const C of new Set(scene.materials.map((m) => m.constructor))) {
      const c = C.prototype.clone;
      if (c) C.prototype.clone = function (...a) { cloning++; try { return c.apply(this, a); } finally { cloning--; } };
    }
  } });
}, Q);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
await page.goto(`http://127.0.0.1:${PORT}/?offline=${MAP}&gamemode=core.tdm&bots=8&test=1&seed=1&god=1&look=core.aztecjaguar${process.env.CD_QUERY ?? ""}`);
await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && window.__match, null, { timeout: 900000, polling: 1000 });
const marks = { play: await page.evaluate(() => performance.now()) };
await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 900000, polling: 500 });
marks.warm = await page.evaluate(() => performance.now());
await sleep(5000);
// Who is worn already, and two looks nobody has.
const step = (n) => page.evaluate((n) => {
  const m = window.__match, bots = m.combatants().filter((c) => c.bot), worn = new Set(m.combatants().map((c) => c.look));
  const late = (window.__late ??= ['core.warlord', 'core.hyena', 'core.visitor', 'core.ember', 'core.elder', 'core.dapper'].find((l) => !worn.has(l)));
  m.swapLook(bots[n], late);
  // In front of the player, so it draws.
  const me = m.actor(window.__cs.slot), f = window.__cs.view.scene.activeCamera.getForwardRay(1).direction, L = Math.hypot(f.x, f.z) || 1, slot = bots[n].slot;
  bots[n].queue.held = true;
  window.__cs.view.scene.onAfterRenderObservable.add(() => Object.assign(bots[n].move.pos, { x: me.move.pos.x + (f.x / L) * (4 + n), y: me.move.pos.y, z: me.move.pos.z + (f.z / L) * (4 + n) }));
  return { t: performance.now(), late, slot };
}, n);
const built = (slot, look) => page.waitForFunction(([s, l]) => { const a = window.__cs.view.avatars.get(s); return a?.anim?.ch && (a.specKey ?? '').includes(`"${l}"`); }, [slot, look], { timeout: 180000, polling: 500 }).then(() => true, () => false);
const a = await step(0); marks.lateLoad = a.t; const okA = await built(a.slot, a.late); await sleep(15000);
const b = await step(1); marks.cloneOnly = b.t; const okB = await built(b.slot, b.late); await sleep(15000);
// The sites this branch changes that St. Jasper's can show: a kick's boot, made and drawn in the same frame, twice.
marks.kick = await page.evaluate(() => { const t = performance.now(); window.__cs.view.localStrike('kick', false); return t; });
await sleep(8000);
marks.fire = await page.evaluate(() => {
  const c = window.__cs.view.scene.getEngine().getRenderingCanvas();
  const ev = (type, buttons) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, buttons, pointerId: 1, pointerType: 'mouse', clientX: 240, clientY: 135 }));
  let d = false; setInterval(() => { d = !d; ev(d ? 'pointerdown' : 'pointerup', d ? 1 : 0); }, 700);
  return performance.now();
});
await sleep(40000);
// Positive control: a lit material with defines nothing else has, made and drawn in the same frame without cloudReady.
marks.control = await page.evaluate(() => {
  const v = window.__cs.view, scene = v.scene, SM = scene.materials.find((m) => m.getClassName() === 'StandardMaterial').constructor;
  const src = scene.meshes.find((m) => m.getTotalVertices() > 0 && m.getTotalVertices() < 200 && m.material?.getClassName() === 'StandardMaterial' && !m.skeleton && !m.hasThinInstances && !m.isAnInstance);
  const t = performance.now();
  scene.onBeforeRenderObservable.addOnce(() => {
    const m = new SM('cq_control', scene); m.useEmissiveAsIllumination = true; m.linkEmissiveWithDiffuse = true;
    const b = src.clone('cq_control_mesh', null); b.material = m; b.setEnabled(true); b.isVisible = true; b.layerMask = 0x0fffffff; b.alwaysSelectAsActiveMesh = true;
    const c = scene.activeCamera, f = c.getForwardRay(3).direction, e = c.globalPosition; b.unfreezeWorldMatrix?.(); b.position.set(e.x + f.x * 3, e.y + f.y * 3, e.z + f.z * 3);
  });
  return t;
});
await sleep(12000);
const r = await page.evaluate(() => {
  const scene = window.__cs.view.scene, users = new Map();
  for (const m of scene.meshes) for (const sm of m.subMeshes ?? []) for (const w of sm._drawWrappers ?? []) {
    const p = w?.effect?.getPipelineContext?.()?.program;
    if (!p) continue;
    const mt = sm.getMaterial?.() ?? m.material;
    (users.get(p) ?? users.set(p, new Map()).get(p)).set(mt, m.name);
  }
  // The plugin's own lines, and the plugin count and code points it adds (found by the positive control: without these no pair matched).
  const cloud = (d) => /^#define (CLOUD(SHADOW|SUN|SKY)|CUSTOM_LIGHT\d+_COLOR|MATERIALPLUGIN_\d+)\b/.test(d);
  const list = window.__progs.map((x, i) => ({ i, t: Math.round(x.t), cloud: x.defs.some((d) => /^#define CLOUDSHADOW\b/.test(d)), key: x.defs.filter((d) => !cloud(d)).sort().join('\n'), lit: x.defs.some((d) => /^#define LIGHT0\b/.test(d)), p: x.p, asked: x.asked }));
  const by = new Map();
  for (const x of list) (by.get(x.key) ?? by.set(x.key, []).get(x.key)).push(x);
  const pairs = [];
  for (const g of by.values()) {
    const w = g.find((x) => x.cloud), o = g.find((x) => !x.cloud);
    if (!w || !o) continue;
    const us = [...(users.get(w.p) ?? []), ...(users.get(o.p) ?? [])].slice(0, 5).map(([m, mesh]) => ({ material: m?.name, mesh, born: window.__born?.get(m) ?? 'before the match scene was published' }));
    const name = (g[0].key.match(/#define SHADER_NAME (.*)/g) ?? []).join(' ');
    pairs.push({ withoutAt: o.t, withAt: w.t, askedWithout: o.asked, askedWith: w.asked, users: us, name });
  }
  return { programs: list.map(({ i, t, cloud, lit, key, p }) => ({ i, t, cloud, lit, key, asked: list[i].asked, users: [...(users.get(p) ?? [])].slice(0, 3).map(([m, mesh]) => `${m?.name}|${mesh}|${m?.getClassName?.()}|${(m?.pluginManager?._plugins ?? []).map((x) => x.name)}`) })), pairs, cloudOn: list.filter((x) => x.cloud).length, lit: list.filter((x) => x.lit).length, sameKeyRepeats: [...by.values()].filter((g) => g.filter((x) => x.cloud).length > 1 || g.filter((x) => !x.cloud).length > 1).length };
});
const phase = (t) => (t < marks.play ? 'loading' : t < marks.warm ? 'play, warm-up running' : t < marks.lateLoad ? 'after warm-up' : t < marks.cloneOnly ? 'late model load' : t < marks.kick ? 'clone only' : t < marks.fire ? 'kick' : t < marks.control ? 'firing' : 'positive control');
const count = {};
for (const p of r.pairs) { const k = phase(Math.max(p.withoutAt, p.withAt)); count[k] = (count[k] ?? 0) + 1; p.phase = k; }
const newBy = {};
for (const p of r.programs) { const k = phase(p.t); newBy[k] = (newBy[k] ?? 0) + 1; }
console.log(`${MAP} ${Q}: ${r.programs.length} programs (${r.lit} lit, ${r.cloudOn} with the cloud shadow); compiled twice for it ${r.pairs.length} ${JSON.stringify(count)}; programs by phase ${JSON.stringify(newBy)}; late body ${a.late} built ${okA}/${okB}; other repeats ${r.sameKeyRepeats}`);
for (const p of r.pairs) console.log(`  ${p.phase}: without ${p.withoutAt} with ${p.withAt}; asked by ${p.askedWithout.map((u) => `${u.material} (${u.mesh}) ${u.born?.how ?? 'early'}@${u.born?.t ?? '-'}`).join(', ') || '?'}; now ${p.users.map((u) => `${u.material} (${u.mesh}) ${u.born.how ?? u.born}${u.born.t ? `@${u.born.t}` : ''}`).join(', ') || 'no user at the end'} ${p.name}`.slice(0, 420));
writeFileSync(OUT, JSON.stringify({ map: MAP, quality: Q, marks, count, newBy, late: a.late, ...r }, null, 1));
await browser.close();
process.exit(0);
