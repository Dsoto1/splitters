// CQ01-BASELINE (perf session, 2026-12-21; docs/perf/2026-12-21-cq01-baseline/README.md): how Balam Nightclaw and two
// contrasting rigs reach the screen. Tools and captures only (proto/cq01-baseline, never merges).
//
//   node tools/perf/cq01-baseline.mjs <part> [out dir]     (after `pnpm build`; serves the build on CQ_PORT, default 4895)
//   parts:
//     inventory  per quality: every character texture the GPU holds (size, format, mip levels, sampling, anisotropy),
//                texture and geometry memory per rig, load timings (fetch, first draw)
//     pictures   the paused frame with each rig at CQ_DIST m (default 0.7,3,10,30), with and without each of our
//                switches (the 1024 cap, anisotropy 16, the low-detail mesh), pixel differences inside the body's box
//     firstperson your own Balam in first person: "Full body" and "Arms only", hip and aimed
//     pacing     frame times (p50/p95/p99/max) for CQ_SECONDS s: solo, two seats in both orders, St. Jasper's crowd
//   env: CQ_MAP=arena  CQ_GRAPHICS=medium  CQ_SIZE=1280x720  CQ_QUALITIES=low,medium,high  CHROMIUM=<path>
//
// Rigs: Balam Nightclaw (core.aztecjaguar, meshy_aztecjaguar: 2048 ETC1S colour, 1024 UASTC normal, capped to 1024 for
// other players in a match), Ser Brannock (core.brannock: 1024 colour, 512 normal, never capped), Honest Abe
// (core.abe: a large Meshy body in Balam's format). Until 2026-12-21 21:49 UTC the third rig was asked for as core.ranger
// (Linktifa), retired since 2026-11-24: RETIRED_LOOKS resolves it to core.abe, so those captures show Honest Abe too.
// Software rendering (SwiftShader): GPU formats here are not a GPU's (no ETC2/ASTC/BC7: RGBA); sizes and mip levels are.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PART = process.argv[2] ?? 'inventory';
const OUT = process.argv[3] ?? 'docs/perf/2026-12-21-cq01-baseline';
const PORT = process.env.CQ_PORT ?? '4895';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.CQ_MAP ?? 'arena';
const GRAPHICS = process.env.CQ_GRAPHICS ?? 'medium';
const [VW, VH] = (process.env.CQ_SIZE ?? '1280x720').split('x').map(Number);
const DISTS = (process.env.CQ_DIST ?? '0.7,3,10,30').split(',').map(Number);
const QUALITIES = (process.env.CQ_QUALITIES ?? 'low,medium,high').split(',');
const SECONDS = Number(process.env.CQ_SECONDS ?? 20);
const RIGS = [
  { id: 'balam', look: 'core.aztecjaguar' },
  { id: 'brannock', look: 'core.brannock' },
  { id: 'abe', look: 'core.abe' },
];
mkdirSync(OUT, { recursive: true });

const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });

/** Before the page's code: wraps the manager of characterTextures.ts as it is made and logs its updates for own bodies. */
function HOLD_LOG() {
  const log = (self.__cqHold = { updates: 0, bodies: {}, copies: {}, prepares: [], heldAll: 0 });
  const ids = new Map();
  let mgr;
  const wrap = (m) => {
    const update = m.update, prepare = m.prepare;
    m.prepare = function (...a) {
      const p = { t: Math.round(performance.now()) };
      log.prepares.push(p);
      return prepare.apply(this, a).then((n) => ((p.done = Math.round(performance.now())), (p.maps = n), n));
    };
    const copyOf = (w) => { const t = w?._texture; if (!t) return null; const s = m.sharps.get(t); if (s) return s; for (const x of m.sharps.values()) if (x.hi === t) return x; return null; };
    m.update = function (bodies, eye, zoom, h) {
      const n = ++log.updates, t = Math.round(performance.now()), k = Math.max(1, zoom), same = 6.5 * Math.max(1, h / 1440);
      const before = bodies.map((v) => { const b = m.bodies.get(v.root); return { shown: !!b?.shown, sharp: !!b?.sharp }; });
      const r = update.call(this, bodies, eye, zoom, h);
      const avatars = self.__cs?.view?.avatars;
      bodies.forEach((v, i) => {
        if (!v.own) return;
        if (!ids.has(v.root)) ids.set(v.root, ids.size + 1);
        const id = ids.get(v.root), b = m.bodies.get(v.root);
        const p = v.root.getAbsolutePosition(), d = Math.hypot(p.x - eye.x, p.z - eye.z) / k;
        const e = (log.bodies[id] ??= { id, slot: null, firstSeen: t, firstDrawn: null, firstSharp: null, refused: 0, changes: [] });
        if (avatars) for (const [slot, a] of avatars) if (a.anim?.ch?.root === v.root) e.slot = slot;
        if (v.drawn) e.firstDrawn ??= t;
        if (b?.sharp) e.firstSharp ??= t;
        if (!before[i].sharp && v.drawn && before[i].shown && d < same) e.refused++;
        const s = copyOf(b?.wrappers[0]);
        const copy = !s ? 'none' : s.failed ? 'failed' : s.ready ? 'ready' : 'loading';
        const map = b?.wrappers[0]?._texture?.width ?? 0;
        const key = [v.drawn, copy, map, d < same].join();
        if (e.key !== key && e.changes.length < 60) e.changes.push({ n, t, drawn: v.drawn, d: +d.toFixed(1), map, copy });
        e.key = key;
      });
      for (const [low, s] of m.sharps) {
        const c = (log.copies[(low.url ?? '?').split('/').pop().slice(0, 40)] ??= { asked: Math.round(s.idleSince), readySeen: null });
        if (s.ready) c.readySeen ??= t;
      }
      log.heldAll = m.stats.held;
      return r;
    };
  };
  Object.defineProperty(self, '__charTexturesMgr', { configurable: true, get: () => mgr, set: (m) => { mgr = m; if (m) wrap(m); } });
}

/** A match with the player as Balam and one bot per rig (looks set in the sim), every body built. */
async function open({ graphics = GRAPHICS, map = MAP, bots = 4, seats = 1, look = 'core.aztecjaguar', extra = '', firstPerson = 'body', look2, seed = 1, holdLog = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  await ctx.addInitScript(
    ({ g, fp }) => {
      try {
        localStorage.setItem('tiletrigger.graphics', g);
        localStorage.setItem('cs.mapVote', '0');
        localStorage.setItem('tiletrigger.sim', 'main');
        localStorage.setItem('tiletrigger.firstPerson', fp);
      } catch {}
      // Frame times from the first frame (pacing).
      const f = (self.__cqFrames = []);
      let last = 0;
      const tick = (t) => {
        if (last) f.push(t - last);
        last = t;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
    { g: graphics, fp: firstPerson },
  );
  // Load phases (the 'load' part): every texture upload to WebGL (time, ms, size, format) and every KTX2 decode sent to a
  // worker and answered (Babylon's decoder pool), from the page's start.
  await ctx.addInitScript(() => {
    const up = (self.__cqUploads = []);
    for (const P of [self.WebGL2RenderingContext]) {
      if (!P) continue;
      for (const name of ['texImage2D', 'compressedTexImage2D', 'texSubImage2D', 'compressedTexSubImage2D', 'texStorage2D']) {
        const orig = P.prototype[name];
        P.prototype[name] = function (...a) {
          const t = performance.now();
          const r = orig.apply(this, a);
          // The size's place differs by call: (…, level, format, w, h) for images, (…, level, x, y, w, h) for sub-images, and
          // texStorage2D's second argument is how many levels, not which (until 2026-12-22 read as one: no upload counted).
          const sub = name.endsWith('SubImage2D'), pic = /^tex(Sub)?Image2D$/.test(name) && a.length <= 7 ? a[a.length - 1] : null; // an image or canvas brings its own size
          const W = pic ? pic.width : sub ? a[4] : a[3], H = pic ? pic.height : sub ? a[5] : a[4];
          up.push({ t, ms: performance.now() - t, name, level: name === 'texStorage2D' ? 0 : a[1], w: typeof W === 'number' ? W : null, h: typeof H === 'number' ? H : null });
          return r;
        };
      }
    }
    const dec = (self.__cqDecodes = []);
    const W = self.Worker;
    self.Worker = function (...args) {
      const w = new W(...args);
      const sent = [];
      const post = w.postMessage.bind(w);
      w.postMessage = (msg, ...rest) => {
        if (msg && msg.action === 'decode') sent.push({ t: performance.now(), bytes: msg.data?.byteLength ?? 0 });
        return post(msg, ...rest);
      };
      w.addEventListener('message', (e) => {
        if (e.data && (e.data.action === 'decoded' || e.data.action === 'decode') && sent.length) {
          const s = sent.shift();
          dec.push({ t0: s.t, ms: performance.now() - s.t, bytes: s.bytes, w: e.data.decodedData?.width, h: e.data.decodedData?.height });
        }
      });
      return w;
    };
    self.Worker.prototype = W.prototype;
  });
  if (holdLog) await ctx.addInitScript(HOLD_LOG);
  const page = await ctx.newPage();
  // Seat 2's look (the couch screen's card in the game; no address asks for it): put into the join call as served.
  if (look2) {
    let put = 0;
    await page.route('**/matchCode-*.js', async (route) => {
      const r = await route.fetch();
      const body = (await r.text()).replace(/(addSeat\((\w+)\.index,\w+\(\2\.index\),)(\w+)\?\.look/, (_, head) => (put++, `${head}${JSON.stringify(look2)}`));
      if (!put) console.log('  (seat 2 look: join call not found)');
      await route.fulfill({ response: r, body });
    });
  }
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  const t0 = Date.now();
  await page.goto(`${CLIENT}/?test=1&seed=${seed}&god=1&name=Tester&offline=${map}&gamemode=core.tdm&bots=${bots}&look=${look}${seats > 1 ? `&seats=${seats}` : ''}${extra}`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && window.__match, null, { timeout: 900000, polling: 1000 });
  const inPlay = (Date.now() - t0) / 1000;
  return { ctx, page, inPlay };
}

/** The bots (first three) given the three rigs' looks, held still; waits until each body is built with its maps. */
async function dressBots(page) {
  await page.evaluate((looks) => {
    const m = window.__match;
    const bots = m.combatants().filter((c) => c.bot);
    looks.forEach((l, i) => bots[i] && m.swapLook(bots[i], l));
    window.__cqBots = bots.slice(0, looks.length).map((c) => c.slot);
    // Held: no moving, no firing (e2e's holdBots).
    for (const c of bots) {
      c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: 0 })));
      c.queue.held = true;
    }
  }, RIGS.map((r) => r.look));
  await page.waitForFunction(
    (looks) => {
      const v = window.__cs.view;
      return window.__cqBots.every((s, i) => {
        const a = v.avatars.get(s);
        return a?.anim?.ch && (a.specKey ?? '').includes(`"${looks[i]}"`);
      });
    },
    RIGS.map((r) => r.look),
    { timeout: 300000, polling: 1000 },
  ).catch(() => console.log('  (not every rig built in time)'));
  await sleep(4000);
}

/** Textures the GPU holds for characters, and geometry per rig. */
async function inventory(page) {
  return page.evaluate(() => {
    const v = window.__cs.view;
    const engine = v.scene.getEngine();
    const tex = [];
    for (const t of engine.getLoadedTexturesCache()) {
      const url = t.url ?? '';
      if (!/characters|atlas|rig|meshy/i.test(url) && !/characterAtlas/i.test(t.label ?? '')) continue;
      tex.push({
        url: url.replace(/^.*\/characters\//, 'characters/').slice(0, 90),
        w: t.width,
        h: t.height,
        base: `${t.baseWidth}x${t.baseHeight}`,
        format: t.format,
        type: t.type,
        compressed: !!t._compression || /ktx2/i.test(url),
        mips: t.generateMipMaps,
        sampling: t.samplingMode,
        isCube: t.isCube,
      });
    }
    // Per rig: its meshes' triangles and vertices (full and low-detail), the materials' maps as bound, and anisotropy.
    const rigs = [];
    const looks = [window.__cs.local?.look].concat(window.__cqBots.map((s) => window.__match.actor(s)?.look));
    const bodies = [window.__cs.slot, ...window.__cqBots].map((s) => v.avatars.get(s));
    bodies.forEach((a, i) => {
      if (!a?.anim?.ch) return;
      const meshes = a.anim.ch.meshes ?? [];
      let tris = 0, verts = 0, bytes = 0, lodTris = 0;
      const maps = new Map();
      for (const m of meshes) {
        tris += (m.getTotalIndices?.() ?? 0) / 3;
        verts += m.getTotalVertices?.() ?? 0;
        for (const k of m.getVerticesDataKinds?.() ?? []) bytes += (m.getVerticesData(k)?.length ?? 0) * 4;
        bytes += (m.getIndices?.()?.length ?? 0) * 4;
        for (const l of m.getLODLevels?.() ?? []) if (l.mesh) lodTris += l.mesh.getTotalIndices() / 3;
        const mat = m.material;
        const mats = mat?.subMaterials ?? [mat];
        for (const sm of mats) {
          if (!sm) continue;
          for (const slot of ['albedoTexture', 'diffuseTexture', 'bumpTexture', 'metallicTexture', 'emissiveTexture']) {
            const t = sm[slot];
            if (!t) continue;
            const s = t.getSize();
            maps.set(`${slot} ${(t.name || t.url || '').replace(/^.*\//, '').slice(0, 40)}`, { size: `${s.width}x${s.height}`, aniso: t.anisotropicFilteringLevel, sampling: t.samplingMode, lodOffset: t.lodLevelInAlpha ? 'alpha' : (t.lodGenerationOffset ?? 0), lodScale: t.lodGenerationScale ?? 1 });
          }
        }
      }
      rigs.push({ who: i === 0 ? 'you' : `bot ${i}`, look: looks[i], tris: Math.round(tris), lodTris: Math.round(lodTris), verts, geometryMB: +(bytes / 1048576).toFixed(2), maps: Object.fromEntries(maps) });
    });
    const mem = window.__memory?.sample?.() ?? null;
    const ct = window.__charTextures?.() ?? null;
    // Load timings: each character file's fetch (resource timing), and the transcoder's.
    const res = performance.getEntriesByType('resource').filter((e) => /characters\/|ktx2|basis/i.test(e.name)).map((e) => ({ file: e.name.replace(/^.*\//, '').slice(0, 60), startMs: Math.round(e.startTime), fetchMs: Math.round(e.responseEnd - e.startTime), kB: Math.round((e.transferSize || e.encodedBodySize) / 1024) }));
    return { tex, rigs, mem: mem && { gpuTextures: mem.gpuTextures, gpuTextureMB: mem.gpuTextureMB }, charTextures: ct, res, renderSize: `${engine.getRenderWidth()}x${engine.getRenderHeight()}`, hwScale: engine.getHardwareScalingLevel() };
  });
}

/** Pause the game: render loop stopped, clocks held, HUD hidden, every body away except the one being drawn. */
async function pause(page) {
  await page.evaluate(() => {
    const v = window.__cs.view;
    const engine = v.scene.getEngine();
    engine.stopRenderLoop();
    const canvas = engine.getRenderingCanvas();
    for (const el of document.body.querySelectorAll('*')) if (el !== canvas && !el.contains(canvas)) el.style.visibility = 'hidden';
    const t = performance.now();
    performance.now = () => t;
    const d0 = Date.now();
    Date.now = () => d0;
  });
}

/** One rig at `d` m in front of the camera, facing it; `opts`: sharp (2048 map), aniso, lod ('full' forces the full mesh). */
async function pose(page, slot, d, opts) {
  return page.evaluate(
    async ({ slot, d, opts }) => {
      const v = window.__cs.view;
      const a = v.avatars.get(slot);
      for (const b of v.avatars.values()) b.root.setEnabled(b === a);
      const meshes = a.anim.ch.meshes;
      if (opts.sharp !== undefined) await window.__charTexturesMgr.swapForTool(meshes, opts.sharp);
      for (const m of meshes) {
        const mats = m.material?.subMaterials ?? [m.material];
        for (const sm of mats) for (const slotName of ['albedoTexture', 'diffuseTexture', 'bumpTexture']) {
          const t = sm?.[slotName];
          if (!t) continue;
          t.__cqAniso ??= t.anisotropicFilteringLevel;
          t.anisotropicFilteringLevel = opts.aniso ?? t.__cqAniso;
        }
        // The low-detail level: kept (Babylon picks it by distance) or taken off for this frame ('full').
        m.__cqLods ??= (m.getLODLevels?.() ?? []).map((l) => [l.distanceOrScreenCoverage ?? l.distance, l.mesh]);
        for (const [dist, lm] of m.__cqLods) if (lm) m.removeLODLevel(lm);
        // Taken off its level list, the low-detail mesh would draw on its own: hidden for 'full', a level again otherwise.
        for (const [dist, lm] of m.__cqLods) if (lm) (opts.lod === 'full' ? lm.setEnabled(false) : (lm.setEnabled(true), m.addLODLevel(dist, lm)));
      }
      const cam = v.scene.activeCamera;
      const eye = cam.globalPosition;
      const f = cam.getForwardRay(1).direction;
      const len = Math.hypot(f.x, f.z) || 1;
      // Close: the chest at the eye's height (what your own forearms fill); further: feet on the eye's floor.
      const drop = d < 1.5 ? 1.25 : 1.6;
      a.root.position.set(eye.x + (f.x / len) * d, eye.y - drop, eye.z + (f.z / len) * d);
      a.root.rotation.y = Math.atan2(-f.x, -f.z);
      a.root.computeWorldMatrix(true);
      for (let i = 0; i < 3; i++) v.scene.render();
      const engine = v.scene.getEngine();
      const w = engine.getRenderWidth();
      const h = engine.getRenderHeight();
      const { min, max } = a.anim.ch.root.getHierarchyBoundingVectors(true);
      const V = min.constructor;
      const vp = cam.viewport.toGlobal(w, h);
      const tm = v.scene.getTransformMatrix();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        const q = V.Project(new V(x, y, z), a.root.getWorldMatrix().constructor.Identity(), tm, vp);
        x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
      }
      const k = window.innerWidth / w;
      const lodUsed = meshes.some((m) => m.getLOD?.(cam) && m.getLOD(cam) !== m);
      return { rect: [Math.max(0, Math.floor(x0 * k)), Math.max(0, Math.floor(y0 * k)), Math.min(window.innerWidth, Math.ceil(x1 * k)), Math.min(window.innerHeight, Math.ceil(y1 * k))], lodUsed, px: Math.round((y1 - y0) * k) };
    },
    { slot, d, opts },
  );
}

const { PNG } = await import('pngjs');
const diff = (a, b, box) => {
  const A = PNG.sync.read(a);
  const B = PNG.sync.read(b);
  const [x0, y0, x1, y1] = box;
  let n = 0, sum = 0, tot = 0;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * A.width + x) * 4;
      const dd = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
      tot++;
      sum += dd;
      if (dd > 2) n++;
    }
  return { changed: n, of: tot, meanDiff: +(sum / Math.max(1, tot)).toFixed(2) };
};
const crop = (png, box) => {
  const A = PNG.sync.read(png);
  const [x0, y0, x1, y1] = box;
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
  const C = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) A.data.copy(C.data, y * w * 4, ((y0 + y) * A.width + x0) * 4, ((y0 + y) * A.width + x0 + w) * 4);
  return PNG.sync.write(C);
};

const results = { part: PART, map: MAP, graphics: GRAPHICS, size: `${VW}x${VH}`, rigs: RIGS };
if (PART === 'inventory') {
  results.byQuality = {};
  for (const q of QUALITIES) {
    const { ctx, page, inPlay } = await open({ graphics: q });
    await dressBots(page);
    const inv = await inventory(page);
    results.byQuality[q] = { inPlay, ...inv };
    console.log(`${q}: in play ${inPlay} s; render ${inv.renderSize}; GPU textures ${inv.mem?.gpuTextures} (${inv.mem?.gpuTextureMB} MB); char textures ${JSON.stringify(inv.charTextures)}`);
    for (const r of inv.rigs) console.log(`  ${r.who} ${r.look}: ${r.tris} tris (low-detail ${r.lodTris}), ${r.verts} verts, ${r.geometryMB} MB geometry; maps ${JSON.stringify(r.maps)}`);
    for (const t of inv.tex) console.log(`  tex ${t.url} ${t.w}x${t.h} (base ${t.base}) fmt ${t.format} mips ${t.mips} sampling ${t.sampling}`);
    for (const r of inv.res) console.log(`  fetch ${r.file}: at ${r.startMs} ms, ${r.fetchMs} ms, ${r.kB} kB`);
    await ctx.close();
  }
} else if (PART === 'pictures') {
  const { ctx, page } = await open();
  await dressBots(page);
  await pause(page);
  const slots = await page.evaluate(() => window.__cqBots);
  results.rows = [];
  for (const [i, rig] of RIGS.entries()) {
    const built = await page.evaluate((s) => !!window.__cs.view.avatars.get(s)?.anim?.ch, slots[i]);
    if (!built) {
      console.log(`${rig.id}: no body built for it (slot ${slots[i]}), skipped`);
      continue;
    }
    for (const d of DISTS) {
      // The game's own choice at this distance (sharp inside ~12 m for others' Meshy bodies), then each switch.
      const variants = [
        ['game', { sharp: d <= 12 }],
        ['capped1024', { sharp: false }],
        ['sharp2048', { sharp: true }],
        ['aniso16', { sharp: d <= 12, aniso: 16 }],
        ['fullmesh', { sharp: d <= 12, lod: 'full' }],
      ];
      const shots = {};
      let box = null;
      // The game's frame twice: the frame-to-frame floor.
      for (const [name, opts] of [['game0', variants[0][1]], ...variants]) {
        const r = await pose(page, slots[i], d, opts);
        box ??= r.rect;
        shots[name] = { png: await page.screenshot({ type: 'png' }), lodUsed: r.lodUsed, px: r.px };
      }
      const row = { rig: rig.id, d, bodyPx: shots.game.px, lodUsed: shots.game.lodUsed, floor: diff(shots.game0.png, shots.game.png, box) };
      for (const [name] of variants.slice(1)) row[name] = diff(shots.game.png, shots[name].png, box);
      results.rows.push(row);
      for (const [name, s] of Object.entries(shots)) if (name !== 'game0') writeFileSync(`${OUT}/${rig.id}-${d}m-${name}.png`, crop(s.png, box));
      console.log(`${rig.id} ${d} m: body ${row.bodyPx} px tall, low-detail mesh ${row.lodUsed}; floor ${row.floor.changed}; capped ${row.capped1024.changed}, sharp ${row.sharp2048.changed}, aniso16 ${row.aniso16.changed}, full mesh ${row.fullmesh.changed} of ${row.floor.of} px changed`);
    }
  }
  await ctx.close();
} else if (PART === 'firstperson') {
  results.rows = [];
  for (const fp of ['body', 'arms']) {
    const { ctx, page } = await open({ firstPerson: fp, bots: 1 });
    await sleep(4000);
    for (const aim of [false, true]) {
      if (aim) await page.mouse.down({ button: 'right' }).catch(() => {});
      await sleep(1500);
      const png = await page.screenshot({ type: 'png' });
      writeFileSync(`${OUT}/firstperson-${fp}-${aim ? 'aimed' : 'hip'}.png`, png);
      const info = await page.evaluate(() => {
        const v = window.__cs.view;
        const own = v.avatars.get(window.__cs.slot);
        const maps = [];
        for (const m of v.scene.meshes) {
          if (!m.isEnabled() || !m.isVisible || !/fp|arms|_fpBody|_fpForearms/i.test(m.name)) continue;
          const t = m.material?.albedoTexture ?? m.material?.diffuseTexture;
          if (t) maps.push(`${m.name}: ${t.getSize().width}x${t.getSize().height} ${(t.url || t.name || '').replace(/^.*\//, '').slice(0, 40)}`);
        }
        return { maps: [...new Set(maps)].slice(0, 8), ownSharp: window.__charTextures?.()?.bodiesSharp };
      });
      results.rows.push({ fp, aim, ...info });
      console.log(`first person ${fp} ${aim ? 'aimed' : 'hip'}: ${JSON.stringify(info)}`);
      if (aim) await page.mouse.up({ button: 'right' }).catch(() => {});
    }
    await ctx.close();
  }
} else if (PART === 'pacing') {
  const pct = (a, p) => a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))];
  results.rows = [];
  const cases = [
    { name: 'solo', o: {} },
    { name: 'split, Balam in seat 1', o: { seats: 2 } },
    { name: 'split, Balam in seat 2', o: { seats: 2, swapSeats: true } },
    { name: "crowd, St. Jasper's High", o: { map: 'st_johns', graphics: 'high', bots: 31 } },
  ];
  for (const { name, o } of cases) {
    const { ctx, page, inPlay } = await open({ map: o.map ?? MAP, graphics: o.graphics ?? GRAPHICS, bots: o.bots ?? 4, seats: o.seats ?? 1 });
    if ((o.bots ?? 4) <= 4) await dressBots(page);
    else {
      // The crowd: a third Balam, a third Brannock, a third Linktifa.
      await page.evaluate((looks) => {
        const m = window.__match;
        m.combatants().filter((c) => c.bot).forEach((c, i) => m.swapLook(c, looks[i % 3]));
        window.__cqBots = [];
      }, RIGS.map((r) => r.look));
      await sleep(15000);
    }
    if (o.swapSeats) {
      // Seat 2 as Balam, seat 1 as Brannock.
      await page.evaluate(() => {
        const m = window.__match;
        const humans = m.combatants().filter((c) => !c.bot);
        if (humans[0]) m.swapLook(humans[0], 'core.brannock');
        if (humans[1]) m.swapLook(humans[1], 'core.aztecjaguar');
      });
      await sleep(5000);
    } else if (o.seats === 2) {
      await page.evaluate(() => {
        const m = window.__match;
        const humans = m.combatants().filter((c) => !c.bot);
        if (humans[1]) m.swapLook(humans[1], 'core.brannock');
      });
      await sleep(5000);
    }
    // Turn a quarter a second (bodies in and out of view), then the window.
    await page.evaluate(() => {
      const a0 = performance.now();
      const y0 = window.__cs.input.yaw;
      window.__cqTurn = setInterval(() => (window.__cs.input.yaw = y0 + ((performance.now() - a0) / 1000) * (Math.PI / 2)), 16);
      window.__cqFrames.length = 0;
    });
    await sleep(SECONDS * 1000);
    const ft = await page.evaluate(() => window.__cqFrames.slice());
    const s = ft.slice().sort((a, b) => a - b);
    const row = { name, inPlay, frames: ft.length, p50: +pct(s, 50).toFixed(1), p95: +pct(s, 95).toFixed(1), p99: +pct(s, 99).toFixed(1), max: +s[s.length - 1].toFixed(1), over100: ft.filter((x) => x > 100).length };
    results.rows.push(row);
    console.log(`${name}: ${row.frames} frames in ${SECONDS} s; p50 ${row.p50} p95 ${row.p95} p99 ${row.p99} max ${row.max} ms; over 100 ms ${row.over100}`);
    await ctx.close();
  }
}
/** In the page: estimated GPU bytes of a texture (block formats at their bits per pixel, mips +⅓) and of a geometry. */
const MEM_FNS = `
window.__cqTexBytes = (t) => {
  const f = t.format, bpp = f === 37492 || f === 37496 || f === 33776 || f === 33777 || f === 36196 ? 4 : f === 37808 || f === 36492 || f === 33779 || f === 37493 || f === 37497 ? 8 : 32;
  const base = (t.width || 0) * (t.height || 0) * (t.isCube ? 6 : 1) * (t.depth || 1) * bpp / 8;
  return t.generateMipMaps ? base * 4 / 3 : base;
};
window.__cqGeoBytes = (g) => {
  if (!g) return 0;
  let b = 0;
  for (const vb of Object.values(g.getVertexBuffers?.() ?? {})) b += vb?.getBuffer?.()?.capacity ?? (vb?.getData?.()?.byteLength ?? 0);
  b += g.getIndexBuffer?.()?.capacity ?? ((g.getIndices?.()?.length ?? 0) * 4);
  return b;
};`;
async function memoryOf(page) {
  return page.evaluate((fns) => {
    eval(fns);
    const v = window.__cs.view;
    const engine = v.scene.getEngine();
    const MB = (b) => +(b / 1048576).toFixed(2);
    const perRig = [];
    const bodies = [[window.__cs.slot, 'you'], ...window.__cqBots.map((s, i) => [s, `bot ${i + 1}`])];
    for (const [slot, who] of bodies) {
      const a = v.avatars.get(slot);
      if (!a?.anim?.ch) continue;
      const texs = new Set(), geos = new Set();
      const meshes = [...a.anim.ch.meshes];
      for (const m of a.anim.ch.meshes) for (const l of m.getLODLevels?.() ?? []) if (l.mesh) meshes.push(l.mesh);
      for (const m of meshes) {
        if (m.geometry) geos.add(m.geometry);
        for (const sm of m.material?.subMaterials ?? [m.material]) for (const t of sm?.getActiveTextures?.() ?? []) texs.add(t.getInternalTexture?.() ?? t);
      }
      let tb = 0, gb = 0;
      for (const t of texs) tb += window.__cqTexBytes(t);
      for (const g of geos) gb += window.__cqGeoBytes(g);
      perRig.push({ who, look: window.__match.actor(slot)?.look, textures: texs.size, textureMB: MB(tb), geometries: geos.size, geometryMB: MB(gb) });
    }
    let all = 0, chars = 0, n = 0;
    for (const t of engine.getLoadedTexturesCache()) {
      const b = window.__cqTexBytes(t);
      all += b;
      n++;
      if (/characters\//.test(t.url ?? '')) chars += b;
    }
    let geo = 0, charGeo = 0;
    for (const g of v.scene.getGeometries()) {
      const b = window.__cqGeoBytes(g);
      geo += b;
      if (g.meshes?.some((m) => /meshy|avatar|rig|char/i.test(m.name))) charGeo += b;
    }
    return { perRig, scene: { textures: n, textureMB: MB(all), characterTextureMB: MB(chars), geometryMB: MB(geo), characterGeometryMB: MB(charGeo), recorder: window.__memory?.sample?.() && { gpuTextureMB: window.__memory.sample().gpuTextureMB } } };
  }, MEM_FNS);
}

const CROWD_LOOKS = ['core.aztecjaguar', 'core.knight', 'core.dapper', 'core.boglurker', 'core.warlord', 'core.hyena', 'core.elder', 'core.visitor', 'core.ember', 'core.mei', 'core.grizzelda', 'core.dale', 'core.brannock', 'core.abe', 'core.frida', 'core.anubis'];

if (PART === 'memory') {
  results.rows = [];
  {
    const { ctx, page } = await open();
    await dressBots(page);
    const m = await memoryOf(page);
    results.rows.push({ case: 'arena, 3 rigs', ...m });
    console.log(`arena: ${JSON.stringify(m)}`);
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ map: 'st_johns', graphics: 'high', bots: 16 });
    await page.evaluate((looks) => {
      const mm = window.__match;
      mm.combatants().filter((c) => c.bot).forEach((c, i) => mm.swapLook(c, looks[i % looks.length]));
      window.__cqBots = mm.combatants().filter((c) => c.bot).slice(0, 3).map((c) => c.slot);
    }, CROWD_LOOKS);
    await sleep(30000);
    const m = await memoryOf(page);
    results.rows.push({ case: "St. Jasper's High, 16 bots, 14 looks", ...m });
    console.log(`crowd: ${JSON.stringify(m.scene)}`);
    await ctx.close();
  }
} else if (PART === 'load') {
  // Each rig's body, cold (its file not loaded before in this page) then warm (a second body of the same look):
  // from the look swap to the fetch, the decodes, the uploads and the first frame its meshes are drawn.
  results.rows = [];
  const { ctx, page } = await open({ look: 'core.dustycolt', bots: 8 });
  await page.evaluate(() => {
    const m = window.__match;
    window.__cqLoadBots = m.combatants().filter((c) => c.bot).map((c) => c.slot);
    for (const c of m.combatants().filter((c) => c.bot)) {
      c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: 0 })));
      c.queue.held = true;
    }
  });
  await sleep(5000);
  let k = 0;
  for (const rig of RIGS) {
    for (const kind of ['cold', 'warm']) {
      const r = await page.evaluate(
        async ({ look, idx }) => {
          const v = window.__cs.view;
          const slot = window.__cqLoadBots[idx];
          const t0 = performance.now();
          const up0 = window.__cqUploads.length, dec0 = window.__cqDecodes.length;
          const before = v.avatars.get(slot)?.anim?.ch ?? null;
          window.__match.swapLook(window.__match.actor(slot), look);
          const drawn = await new Promise((done) => {
            const obs = v.scene.onAfterRenderObservable.add(() => {
              const a = v.avatars.get(slot);
              const act = v.scene.getActiveMeshes();
              // The new body (a character object other than the one before the swap) with a mesh drawn this frame.
              if (a?.anim?.ch && a.anim.ch !== before && a.anim.ch.meshes.some((m) => m.isEnabled() && m.isVisible && act.data.indexOf(m) >= 0)) {
                v.scene.onAfterRenderObservable.remove(obs);
                done(performance.now());
              }
            });
            setTimeout(() => (v.scene.onAfterRenderObservable.remove(obs), done(null)), 120000);
          });
          const res = performance.getEntriesByType('resource').filter((e) => e.startTime >= t0 && /\.glb|\.jpg|\.png|\.ktx2/.test(e.name));
          // Map-sized uploads only (level 0, 256 px or more): the per-frame data textures (bones, 120×120 etc.) left out.
          const ups = window.__cqUploads.slice(up0).filter((u) => (drawn === null || u.t <= drawn) && u.name !== 'texStorage2D' && u.level === 0 && (u.w ?? 0) >= 256 && (u.h ?? 0) >= 256);
          const decs = window.__cqDecodes.slice(dec0).filter((d) => drawn === null || d.t0 <= drawn);
          return {
            firstDrawMs: drawn === null ? null : Math.round(drawn - t0),
            fetch: res.map((e) => ({ file: e.name.replace(/^.*\//, '').replace(/\?.*$/, ''), atMs: Math.round(e.startTime - t0), ms: Math.round(e.responseEnd - e.startTime), kB: Math.round((e.transferSize || e.encodedBodySize) / 1024) })),
            decodes: decs.length,
            decodeMs: Math.round(decs.reduce((a, d) => a + d.ms, 0)),
            decodeLongestMs: Math.round(Math.max(0, ...decs.map((d) => d.ms))),
            uploads: ups.length,
            uploadMs: +ups.reduce((a, u) => a + u.ms, 0).toFixed(1),
            uploadLongestMs: +Math.max(0, ...ups.map((u) => u.ms)).toFixed(1),
            uploadSizes: [...new Set(ups.map((u) => `${u.w}x${u.h} ${u.name}`))].slice(0, 8),
            newBody: drawn !== null,
          };
        },
        { look: rig.look, idx: k++ },
      );
      results.rows.push({ rig: rig.id, kind, ...r });
      console.log(`${rig.id} ${kind}: first draw ${r.firstDrawMs} ms; fetch ${JSON.stringify(r.fetch)}; decodes ${r.decodes} (${r.decodeMs} ms, longest ${r.decodeLongestMs}); uploads ${r.uploads} (${r.uploadMs} ms, longest ${r.uploadLongestMs}) ${JSON.stringify(r.uploadSizes)}`);
      await sleep(3000);
    }
  }
  await ctx.close();
} else if (PART === 'split') {
  // Two seats, both orders: the maps each seat's body and the other rigs hold, and one paused picture with Balam 3 m
  // in front of one seat and Ser Brannock 3 m in front of the other.
  results.rows = [];
  for (const order of ['Balam seat 1', 'Balam seat 2']) {
    const { ctx, page } = await open({ seats: 2, look: order === 'Balam seat 1' ? 'core.aztecjaguar' : 'core.brannock' });
    await page.evaluate((order) => {
      const m = window.__match;
      const humans = m.combatants().filter((c) => !c.bot);
      if (humans[1]) m.swapLook(humans[1], order === 'Balam seat 1' ? 'core.brannock' : 'core.aztecjaguar');
    }, order);
    await dressBots(page);
    const maps = await page.evaluate(() => {
      const v = window.__cs.view;
      const out = [];
      for (const c of window.__match.combatants()) {
        const a = v.avatars.get(c.slot);
        const mat = a?.anim?.ch?.meshes?.[0]?.material;
        const t = mat?.albedoTexture ?? mat?.diffuseTexture;
        out.push({ slot: c.slot, seat: c.bot ? null : 'seat', look: c.look, albedo: t ? `${t.getSize().width}` : null });
      }
      return { bodies: out, charTextures: window.__charTextures?.() };
    });
    await pause(page);
    const slots = await page.evaluate(() => window.__cqBots);
    await page.evaluate(({ bal, bra }) => {
      const v = window.__cs.view;
      const cams = v.scene.activeCameras?.length ? v.scene.activeCameras : [v.scene.activeCamera];
      for (const b of v.avatars.values()) b.root.setEnabled(false);
      [[bal, cams[0]], [bra, cams[1] ?? cams[0]]].forEach(([slot, cam]) => {
        const a = v.avatars.get(slot);
        if (!a) return;
        a.root.setEnabled(true);
        const eye = cam.globalPosition;
        const f = cam.getForwardRay(1).direction;
        const len = Math.hypot(f.x, f.z) || 1;
        a.root.position.set(eye.x + (f.x / len) * 3, eye.y - 1.6, eye.z + (f.z / len) * 3);
        a.root.rotation.y = Math.atan2(-f.x, -f.z);
        a.root.computeWorldMatrix(true);
      });
      for (let i = 0; i < 3; i++) v.scene.render();
    }, { bal: slots[0], bra: slots[1] });
    const tag = order === 'Balam seat 1' ? 'balam-seat1' : 'balam-seat2';
    writeFileSync(`${OUT}/split-${tag}.png`, await page.screenshot({ type: 'png' }));
    results.rows.push({ order, ...maps });
    console.log(`split ${order}: ${JSON.stringify(maps)}`);
    await ctx.close();
  }
} else if (PART === 'crowd') {
  // St. Jasper's High, 16 bots in 14 looks (more than the 8 sharp looks the game keeps): for 90 s, turning, every 10th
  // frame each other body on screen nearer than 12 m: is its colour map 1024 or 2048? A picture of the first one at 1024.
  const { ctx, page } = await open({ map: 'st_johns', graphics: 'high', bots: 16 });
  await page.evaluate((looks) => {
    const m = window.__match;
    m.combatants().filter((c) => c.bot).forEach((c, i) => m.swapLook(c, looks[i % looks.length]));
  }, CROWD_LOOKS);
  await sleep(30000);
  await page.evaluate(() => {
    const v = window.__cs.view;
    const st = (window.__cqCrowd = { samples: 0, near: 0, near1024: 0, near2048: 0, byLook: {}, shot: null, frames: [] });
    let f = 0, last = 0;
    const a0 = performance.now();
    const y0 = window.__cs.input.yaw;
    window.__cqTurn = setInterval(() => (window.__cs.input.yaw = y0 + ((performance.now() - a0) / 1000) * (Math.PI / 4)), 16);
    v.scene.onAfterRenderObservable.add(() => {
      const t = performance.now();
      if (last) st.frames.push(t - last);
      last = t;
      if (++f % 10) return;
      st.samples++;
      const cam = v.scene.activeCamera;
      const eye = cam.globalPosition;
      for (const [slot, a] of v.avatars) {
        if (slot === window.__cs.slot || !a?.anim?.ch || !a.root.isEnabled()) continue;
        const p = a.root.position;
        const d = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
        if (d > 12) continue;
        const m0 = a.anim.ch.meshes[0];
        if (!m0?.isInFrustum?.(v.scene.frustumPlanes)) continue;
        const t0 = m0.material?.albedoTexture;
        if (!t0 || !/meshy/i.test(`${t0.name ?? ''} ${t0.url ?? ''}`)) continue;
        const w = t0.getSize().width;
        st.near++;
        if (w >= 2048) st.near2048++;
        else {
          st.near1024++;
          st.byLook[slot] = (st.byLook[slot] ?? 0) + 1;
          if (!st.shot) st.shot = { slot, look: a.look, d: +d.toFixed(1), at: Math.round(t - a0), ct: window.__charTextures?.() };
        }
      }
    });
  });
  // A picture as soon as a body inside 12 m is at 1024.
  let pictured = false;
  for (let s = 0; s < 90; s += 2) {
    await sleep(2000);
    if (!pictured) {
      const shot = await page.evaluate(() => window.__cqCrowd.shot);
      if (shot) {
        writeFileSync(`${OUT}/crowd-near-1024.png`, await page.screenshot({ type: 'png' }));
        pictured = true;
      }
    }
  }
  const st = await page.evaluate(() => ({ ...window.__cqCrowd, frames: undefined, ft: window.__cqCrowd.frames.slice(), ct: window.__charTextures?.() }));
  const s = st.ft.slice().sort((a, b) => a - b);
  const pct = (p) => +s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))].toFixed(1);
  results.crowd = { samples: st.samples, nearBodies: st.near, near2048: st.near2048, near1024: st.near1024, share1024: st.near ? +(st.near1024 / st.near).toFixed(3) : null, byLook: st.byLook, firstShot: st.shot, charTextures: st.ct, frames: st.ft.length, p50: pct(50), p95: pct(95), p99: pct(99), max: +s[s.length - 1]?.toFixed(1) };
  console.log(`crowd: ${JSON.stringify(results.crowd)}`);
  await ctx.close();
}

/** In the page: every body's colour map and what characterTextures.ts holds for it (its own rule, read not guessed). */
const MAPS_FN = `window.__cqMaps = () => {
  const v = window.__cs.view, mgr = window.__charTexturesMgr, m = window.__match;
  const cam = v.scene.activeCamera, eye = cam.globalPosition;
  const size = (ms) => Math.max(0, ...ms.map((x) => (x.material?.albedoTexture ?? x.material?.diffuseTexture)?.getSize?.().width ?? 0));
  const out = [];
  for (const [slot, a] of v.avatars) {
    if (!a?.anim?.ch) continue;
    const p = a.anim.ch.root.getAbsolutePosition();
    const b = mgr?.bodies?.get(a.anim.ch.root);
    const actor = m.actor(slot);
    out.push({ slot, look: actor?.look, human: !actor?.bot, d: +Math.hypot(p.x - eye.x, p.z - eye.z).toFixed(1), map: size(a.anim.ch.meshes), sharp: b?.sharp ?? null, shown: b?.shown ?? null, hiddenSelf: !!a.hiddenSelf });
  }
  const fp = v.scene.meshes.filter((x) => /_fpForearms|_fpBody/.test(x.name) && !x.isDisposed()).map((x) => ({ mesh: x.name, enabled: x.isEnabled(), layer: x.layerMask, map: size([x]) }));
  const arms = (v.seats ?? []).map((s) => ({ seat: s.index, look: s.fpArms?.look, map: size(s.fpArms?.anim?.ch?.meshes ?? []), meshes: (s.fpArms?.anim?.ch?.meshes ?? []).slice(0, 4).map((x) => x.material?.name), fpBody: !!s.fpBody }));
  return { cam: cam.name, bodies: out, fp, arms, ct: window.__charTextures?.() };
};`;
const frames = (page, n) => page.evaluate((n) => new Promise((res) => { const s = window.__cs.view.scene; let k = 0; const o = s.onAfterRenderObservable.add(() => { if (++k >= n) { s.onAfterRenderObservable.remove(o); res(); } }); }), n);

/** The paused frame with every seat's body at 1024 and at 2048: as it stands, and (split) with seat 1's body 2.5 m in front of seat 2. */
async function holdPictures(page, c) {
  await pause(page);
  const out = {};
  const shoot = async (tag) => {
    const shots = {};
    for (const [name, sharp] of [['1024', false], ['1024b', false], ['2048', true]]) {
      await page.evaluate(async (sharp) => {
        const v = window.__cs.view;
        for (const x of window.__match.combatants()) if (!x.bot) { const ch = v.avatars.get(x.slot)?.anim?.ch; if (ch) await window.__charTexturesMgr.swapForTool(ch.meshes, sharp); }
        for (let i = 0; i < 2; i++) v.scene.render();
      }, sharp);
      shots[name] = await page.screenshot({ type: 'png' });
      if (name !== '1024b') writeFileSync(`${OUT}/hold-${c.name}-${tag}-${name}.png`, shots[name]);
    }
    const halves = c.seats > 1 ? { seat1: [0, 0, VW, VH / 2], seat2: [0, VH / 2, VW, VH] } : { view: [0, 0, VW, VH] };
    out[tag] = Object.fromEntries(Object.entries(halves).map(([k, box]) => [k, { floor: diff(shots['1024'], shots['1024b'], box), change: diff(shots['1024b'], shots['2048'], box) }]));
  };
  await shoot('asis');
  if (c.seats > 1 && !c.tp) for (const dist of [2.5, 1.5]) {
    await page.evaluate((dist) => {
      const v = window.__cs.view, a = v.avatars.get(window.__cs.slot), cam = v.seats[1].camera, eye = cam.globalPosition, f = cam.getForwardRay(1).direction, len = Math.hypot(f.x, f.z) || 1;
      a.root.position.set(eye.x + (f.x / len) * dist, eye.y - 1.6, eye.z + (f.z / len) * dist);
      a.root.rotation.y = Math.atan2(-f.x, -f.z);
      a.root.computeWorldMatrix(true);
    }, dist);
    await shoot(`seat1-before-seat2-${dist}m`);
  }
  return out;
}

if (PART === 'hold') {
  // Do the bodies of the players on this screen get their 2048 map? Every update of characterTextures.ts is logged from the
  // page's first (HOLD_LOG in open()), CQ_LOADS loads a case, a different seed (spawn places) each load. Then, in split:
  // seat 2 put 14 m or more away, back beside seat 1, and seat 1 killed: what frees a refused body. Pictures on load 1.
  results.rows = [];
  const B = 'core.aztecjaguar', A = 'core.abe';
  const cases = [
    { name: 'solo-fp', seats: 1, look: B },
    { name: 'solo-tp', seats: 1, look: B, tp: true },
    { name: 'split-same', seats: 2, look: B, look2: B },
    { name: 'split-balam-abe', seats: 2, look: B, look2: A },
    { name: 'split-abe-balam', seats: 2, look: A, look2: B },
    { name: 'split-same-tp', seats: 2, look: B, look2: B, tp: true },
  ].filter((c) => !process.env.CQ_CASES || process.env.CQ_CASES.split(',').includes(c.name));
  const LOADS = Number(process.env.CQ_LOADS ?? 5);
  const state = (page) => page.evaluate(() => { const r = window.__cqMaps(); return { t: Math.round(performance.now()), cam: r.cam, bodies: r.bodies.filter((b) => b.human), fp: r.fp, arms: r.arms, ct: r.ct }; });
  for (const c of cases) for (let load = 1; load <= LOADS; load++) {
    const { ctx, page } = await open({ seats: c.seats, bots: 1, look: c.look, look2: c.look2, seed: load, holdLog: true });
    await page.evaluate(MAPS_FN);
    const row = { case: c.name, load, playAt: await page.evaluate(() => Math.round(performance.now())), steps: {} };
    row.seatsApart = await page.evaluate(() => { const [a, b] = window.__match.combatants().filter((x) => !x.bot).map((x) => x.move.pos); return b ? +Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z).toFixed(2) : null; });
    if (c.tp) await page.evaluate(() => { window.__cs.input.onAction.get('thirdPerson')(); for (const s of window.__couch?.seats ?? []) s.seat.input.onAction.get('thirdPerson')(); });
    await frames(page, 60);
    row.steps.start = await state(page);
    if (load === 1) row.pictures = await holdPictures(page, c);
    else if (c.seats > 1 && !c.tp) {
      const place = (far) => page.evaluate((far) => {
        const m = window.__match, [a, b] = m.combatants().filter((x) => !x.bot);
        const spots = m.map.entities.filter((e) => /spawn/i.test(e.kind)).map((e) => ({ x: e.position[0], y: e.position[1], z: e.position[2] }));
        const d = (p) => Math.hypot(p.x - a.move.pos.x, p.z - a.move.pos.z);
        const to = far ? spots.sort((p, q) => d(q) - d(p))[0] : { x: a.move.pos.x + 1.5, y: a.move.pos.y, z: a.move.pos.z };
        Object.assign(b.move.pos, to);
        return +d(to).toFixed(1);
      }, far);
      row.apart = await place(true);
      await frames(page, 24);
      row.steps.apart = await state(page);
      await place(false);
      await frames(page, 24);
      row.steps.beside = await state(page);
      await page.evaluate(() => { const m = window.__match; m.kill(m.actor(window.__cs.slot), null, 'core.rockets'); });
      row.died = await page.waitForFunction(() => !window.__match.actor(window.__cs.slot).alive, null, { timeout: 20000 }).then(() => true, () => false);
      row.back = await page.waitForFunction(() => window.__match.actor(window.__cs.slot).alive, null, { timeout: 120000 }).then(() => true, () => false);
      await frames(page, 40);
      row.steps.respawned = await state(page);
    }
    row.log = await page.evaluate(() => window.__cqHold);
    results.rows.push(row);
    const brief = (s) => s.bodies.map((b) => `${b.slot}:${(b.look ?? '').replace('core.', '')} ${b.d}m ${b.map}`).join(', ');
    console.log(`hold ${c.name} #${load}: ${Object.entries(row.steps).map(([k, s]) => `${k} [${brief(s)}] held ${s.ct?.held}`).join(' | ')}`);
    if (load === 1) console.log(`  own-view meshes ${JSON.stringify(row.steps.start.fp)} arms ${JSON.stringify(row.steps.start.arms)}; pictures ${JSON.stringify(row.pictures)}`);
    for (const b of Object.values(row.log.bodies)) console.log(`  slot ${b.slot} body ${b.id}: first drawn ${b.firstDrawn}, sharp ${b.firstSharp}, refused ${b.refused}; ${b.changes.map((x) => `${x.t}:${x.drawn ? 'D' : '-'}${x.d}m ${x.map} copy ${x.copy}`).join(' > ')}`.slice(0, 700));
    console.log(`  copies ${JSON.stringify(row.log.copies)} prepare ${JSON.stringify(row.log.prepares)} play ${row.playAt} seats ${row.seatsApart} m apart in the sim`);
    writeFileSync(`${OUT}/${PART}${process.env.CQ_CASES ? `-${process.env.CQ_CASES.replace(/,/g, '_')}` : ''}.json`, JSON.stringify(results, null, 1));
    await ctx.close();
  }
} else if (PART === 'texels') {
  // The forearms in first person: how many screen pixels one texel of the 2048 colour map covers, per triangle facing the
  // eye and on screen (its area on screen, skinned as drawn, over its area in the map). Over 1: the map is magnified, so its
  // texel area limits the picture whatever the compression; under 1: it is minified.
  const { ctx, page } = await open({ bots: 1 });
  await frames(page, 30);
  await pause(page);
  results.texels = await page.evaluate(() => {
    const v = window.__cs.view, scene = v.scene, cam = scene.activeCamera, e = scene.getEngine(), W = e.getRenderWidth(), H = e.getRenderHeight();
    const out = [];
    for (const m of scene.meshes.filter((x) => /_fpForearms/.test(x.name) && x.isEnabled())) {
      const pos = m.getPositionData(true, true), uv = m.getVerticesData('uv'), idx = m.getIndices(), tex = m.material.albedoTexture.getSize().width;
      const wm = m.computeWorldMatrix(true).multiply(scene.getTransformMatrix()).m, at = (i) => { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], w = x * wm[3] + y * wm[7] + z * wm[11] + wm[15]; return [((x * wm[0] + y * wm[4] + z * wm[8] + wm[12]) / w + 1) * W / 2, ((x * wm[1] + y * wm[5] + z * wm[9] + wm[13]) / w + 1) * H / 2, w]; };
      const rows = [];
      let sign = [0, 0];
      for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], [A, B, C] = [at(a), at(b), at(c)];
        if (Math.min(A[2], B[2], C[2]) <= 0.02 || ![A, B, C].some((p) => p[0] >= 0 && p[0] < W && p[1] >= 0 && p[1] < H)) continue;
        const s = ((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])) / 2;
        const t = Math.abs((uv[b * 2] - uv[a * 2]) * (uv[c * 2 + 1] - uv[a * 2 + 1]) - (uv[c * 2] - uv[a * 2]) * (uv[b * 2 + 1] - uv[a * 2 + 1])) / 2 * tex * tex;
        if (t > 0 && Math.abs(s) > 0.5) { rows.push([s, t]); sign[s > 0 ? 0 : 1]++; }
      }
      const stat = (list) => { list = list.map(([s, t]) => [Math.abs(s), t]).sort((p, q) => p[0] / p[1] - q[0] / q[1]); const all = list.reduce((x, p) => x + p[0], 0); const q = (f) => { let c = 0; for (const p of list) if ((c += p[0]) >= all * f) return +(p[0] / p[1]).toFixed(2); }; return { triangles: list.length, screenPx: Math.round(all), texels: Math.round(list.reduce((x, p) => x + p[1], 0)), pxPerTexelArea: { p10: q(0.1), p50: q(0.5), p90: q(0.9) }, shareMagnified: +(list.filter((p) => p[0] > p[1]).reduce((x, p) => x + p[0], 0) / all).toFixed(3) }; };
      out.push({ mesh: m.name, map: tex, screen: `${W}x${H}`, sideA: stat(rows.filter((r) => r[0] > 0)), sideB: stat(rows.filter((r) => r[0] < 0)) });
    }
    return out;
  });
  console.log(JSON.stringify(results.texels));
  await ctx.close();
} else if (PART === 'crowdstaged') {
  // 16 bots in 16 looks, held in an arc in front of the player on St. Jasper's High. 'far': 7–11.5 m (outside the 6.5 m in
  // which swaps are held, so only the 8-look limit refuses). 'near': put straight at 2.5–6 m. 'walkin': from 16 m to 3 m.
  results.rows = [];
  // 'walkslow': the same walk at 0.08 m a frame, a run (5 m/s) at 60 frames a second, from 13 m.
  for (const mode of (process.env.CQ_MODES ?? 'far,near,walkin').split(',')) {
    const { ctx, page } = await open({ map: 'st_johns', graphics: 'high', bots: 16 });
    await page.evaluate(MAPS_FN);
    await page.evaluate(({ looks, mode }) => {
      const m = window.__match, me = m.actor(window.__cs.slot), home = { ...me.move.pos }, yaw = window.__cs.input.yaw;
      const f = window.__cs.view.scene.activeCamera.getForwardRay(1).direction;
      const base = Math.atan2(f.x, f.z);
      const bots = m.combatants().filter((c) => c.bot);
      bots.forEach((c, i) => {
        m.swapLook(c, looks[i % looks.length]);
        c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((x) => ({ ...x, forward: 0, right: 0, buttons: 0 })));
        c.queue.held = true;
      });
      window.__cqStep = 0;
      window.__cqPlace = () => {
        Object.assign(me.move.pos, home); window.__cs.input.yaw = yaw;
        bots.forEach((c, i) => {
          if (!c.alive) return;
          const a = base + ((i % 8) - 3.5) * 0.15, k = i / Math.max(1, bots.length - 1);
          const r = mode === 'far' ? 7 + k * 4.5 : mode === 'near' ? 2.5 + k * 3.5 : mode === 'walkslow' ? Math.max(3 + k * 3, 13 - window.__cqStep * 0.08) : Math.max(3 + k * 3, 16 - window.__cqStep * 0.5);
          Object.assign(c.move.pos, { x: home.x + Math.sin(a) * r, y: home.y + 0.1, z: home.z + Math.cos(a) * r });
          if (c.move.vel) Object.assign(c.move.vel, { x: 0, y: 0, z: 0 });
        });
      };
      window.__cs.view.scene.onAfterRenderObservable.add(() => { window.__cqStep++; window.__cqPlace(); });
      window.__cqPlace();
    }, { looks: CROWD_LOOKS, mode });
    await frames(page, mode === 'walkslow' ? 140 : mode === 'walkin' ? 60 : 48);
    const r = await page.evaluate(() => window.__cqMaps());
    const others = r.bodies.filter((b) => !b.human && b.d <= 12);
    // Bodies that have a 2048 map to give (Meshy looks whose file was cut): Ser Brannock's is 1024 in the file.
    const can = others.filter((b) => b.look !== 'core.brannock');
    const at1024 = can.filter((b) => b.map < 2048).sort((a, b) => a.d - b.d);
    writeFileSync(`${OUT}/crowdstaged-${mode}.png`, await page.screenshot({ type: 'png' }));
    // Would it show? The same paused frame with each such body given its 2048 map.
    let shows = null;
    if (at1024.length) {
      // Their 2048 copies made while the game still runs: uploads wait for its frames, so asking once paused never ended.
      const made = await page.evaluate((slots) => Promise.race([Promise.all(slots.map((x) => window.__charTexturesMgr.prepare(window.__cs.view.avatars.get(x).anim.ch.meshes))).then((n) => n.reduce((a, b) => a + b, 0)), new Promise((r) => setTimeout(() => r(-1), 240000))]), at1024.map((b) => b.slot));
      console.log(`  ${mode}: ${made} copies ready for ${at1024.length} bodies`);
      await page.evaluate(() => { const v = window.__cs.view, e = v.scene.getEngine(); e.stopRenderLoop(); const t = performance.now(); performance.now = () => t; const d = Date.now(); Date.now = () => d; const c = e.getRenderingCanvas(); for (const el of document.body.querySelectorAll('*')) if (el !== c && !el.contains(c)) el.style.visibility = 'hidden'; for (let i = 0; i < 2; i++) v.scene.render(); });
      const set = (sharp) => page.evaluate(async ([slots, sharp]) => { const v = window.__cs.view; let n = 0; for (const s of slots) if (await window.__charTexturesMgr.swapForTool(v.avatars.get(s).anim.ch.meshes, sharp)) n++; for (let i = 0; i < 2; i++) v.scene.render(); return n; }, [at1024.map((b) => b.slot), sharp]);
      await set(false);
      const a0 = await page.screenshot({ type: 'png' });
      await set(false);
      const a1 = await page.screenshot({ type: 'png' });
      const swapped = await set(true);
      const b1 = await page.screenshot({ type: 'png' });
      writeFileSync(`${OUT}/crowdstaged-${mode}-capped.png`, a1);
      writeFileSync(`${OUT}/crowdstaged-${mode}-sharp.png`, b1);
      const box = [0, 0, VW, VH];
      shows = { swapped, floor: diff(a0, a1, box), change: diff(a1, b1, box) };
    }
    const row = { mode, within12: others.length, canSharpen: can.length, at1024: at1024.length, nearestAt1024: at1024.slice(0, 4), looks: new Set(can.map((b) => b.look)).size, charTextures: r.ct, shows, bodies: r.bodies };
    results.rows.push(row);
    console.log(`crowdstaged ${mode}: ${others.length} bodies within 12 m, ${can.length} can have 2048 (${row.looks} looks), ${at1024.length} at 1024; nearest ${JSON.stringify(row.nearestAt1024)}; ${JSON.stringify(r.ct)}; shows ${JSON.stringify(shows)}`);
    await ctx.close();
  }
}
writeFileSync(`${OUT}/${PART}${PART === 'hold' && process.env.CQ_CASES ? `-${process.env.CQ_CASES.replace(/,/g, '_')}` : PART === 'crowdstaged' && process.env.CQ_MODES ? `-${process.env.CQ_MODES.replace(/,/g, '_')}` : ''}.json`, JSON.stringify(results, null, 1));
await browser.close();
stop();
process.exit(0);
