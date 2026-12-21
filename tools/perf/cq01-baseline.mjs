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
// other players in a match), Ser Brannock (core.brannock: 1024 colour, 512 normal, never capped), Linktifa
// (core.ranger: part-built Quaternius on rig.glb, JPEG cloth, skin/hair on the match atlas).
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
  { id: 'ranger', look: 'core.ranger' },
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

/** A match with the player as Balam and one bot per rig (looks set in the sim), every body built. */
async function open({ graphics = GRAPHICS, map = MAP, bots = 3, seats = 1, look = 'core.aztecjaguar', extra = '', firstPerson = 'body' } = {}) {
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
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  const t0 = Date.now();
  await page.goto(`${CLIENT}/?test=1&seed=1&god=1&name=Tester&offline=${map}&gamemode=core.tdm&bots=${bots}&look=${look}${seats > 1 ? `&seats=${seats}` : ''}${extra}`);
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
        return a?.anim?.ch && a.look === looks[i];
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
    const { ctx, page, inPlay } = await open({ map: o.map ?? MAP, graphics: o.graphics ?? GRAPHICS, bots: o.bots ?? 3, seats: o.seats ?? 1 });
    if ((o.bots ?? 3) <= 3) await dressBots(page);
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
writeFileSync(`${OUT}/${PART}.json`, JSON.stringify(results, null, 1));
await browser.close();
stop();
process.exit(0);
