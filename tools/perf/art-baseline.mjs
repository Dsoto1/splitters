#!/usr/bin/env node
// Art baseline (lane B, ART01–ART03; docs/perf/2026-12-18-art-baseline.md): one fixed camera path on a map, at one
// quality and seat count, measured the same way before and after a batch of new MapMaker surfaces, so a batch's cost
// is a diff against the same path and not a feeling.
//
// Per run (a fresh page load, `?test=1&seed=…&god=1`, one bot taken out, nobody fighting): texture bytes in total and by
// texture and material (from each loaded texture's size, format and mips), shader programs at the loading gate, after
// the warm-up and first built along the path, and at each stop of the path: draw calls per frame, active meshes and
// materials per view, frame time. Repeats give the spread.
//
//   pnpm build
//   node tools/perf/art-baseline.mjs --map step_temple --quality medium --views 1 [--repeats 3] [--out file.json]
//   node tools/perf/art-baseline.mjs --diff before.json after.json        (a later run against this baseline)
//   node tools/perf/art-baseline.mjs --table a.json b.json …              (the doc's tables, Markdown)
//   options: --seed 1  --size 960x540  --settle 8 (s at a stop before measuring)  --measure 8 (s measured per stop)
//            --path <file> (the stops; default docs/perf/2026-12-18-art-baseline/path-<map>.json, made on first use
//            and reused after, so every later run walks the same stops)  --port 4337  --dist <build folder>
//   CHROMIUM=<browser binary>
//
// Software rendering here (SwiftShader, no GPU): counts and bytes carry over to real machines, frame times don't (they
// compare runs on this machine only). Local browser runs one at a time (CLAUDE.md).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      if (v !== undefined) o[k] = v;
      else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) o[k] = argv[++i];
      else o[k] = true;
    } else o._.push(a);
  }
  return o;
}

// ---------- statistics ----------

export function quantile(xs, q) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1));
  return s[i];
}
const median = (xs) => quantile(xs, 0.5);
const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

// ---------- texture bytes ----------

/** Bits per texel of a WebGL internal format (compressed ones by block size); null when unknown. */
export function bitsPerTexel(format, type, compressed) {
  // (A compressed texture's format is the GL enum itself: 0x83F0 and up.)
  if (compressed || format > 0x1000) {
    // S3TC/DXT1, ETC1/ETC2 RGB, PVRTC 4bpp: 4; DXT3/5, BPTC, ETC2 RGBA, ASTC 4x4: 8.
    const four = [0x83f0, 0x83f1, 0x8d64, 0x9274, 0x9275, 0x9276, 0x9277, 0x9270, 0x9271, 0x8c00, 0x8c02];
    return four.includes(format) ? 4 : 8;
  }
  // Babylon's Constants: TEXTUREFORMAT_* (5 RGBA, 4 RGB, 7 RG, 6 R, 1 LUMINANCE, 2 LUMINANCE_ALPHA, 0 ALPHA, depth ...)
  // and TEXTURETYPE_* (0 UNSIGNED_BYTE, 1 FLOAT, 2 HALF_FLOAT, ...).
  const channels = { 0: 1, 1: 1, 2: 2, 4: 3, 5: 4, 6: 1, 7: 2, 8: 1, 9: 2, 10: 3, 11: 4 }[format] ?? 4;
  const bytes = { 0: 1, 1: 4, 2: 2, 3: 1, 4: 2, 5: 2, 6: 4, 7: 4, 8: 2, 9: 2, 10: 2, 11: 4, 12: 4, 13: 4, 14: 4, 15: 4 }[type] ?? 1;
  return channels * bytes * 8;
}

/** Bytes a texture holds on the GPU: every face and layer, its mip chain when it has one (4/3 of the top level). */
export function textureBytes(t) {
  const bpp = bitsPerTexel(t.format, t.type, t.compressed);
  const faces = t.cube ? 6 : 1;
  const layers = Math.max(1, t.depth || 1);
  const top = (t.w * t.h * bpp) / 8;
  return Math.round(top * faces * layers * (t.mips ? 4 / 3 : 1) * Math.max(1, t.samples || 1));
}

// ---------- the page side ----------

/** Runs in the page: every loaded texture with what it is and who uses it. */
function pageTextures() {
  const scene = window.__cs.view.scene;
  const engine = scene.getEngine();
  const users = new Map();
  for (const m of scene.materials) {
    let list = [];
    try {
      list = m.getActiveTextures?.() ?? [];
    } catch {}
    for (const tx of list) {
      const it = tx?.getInternalTexture?.() ?? tx?._texture;
      if (!it) continue;
      if (!users.has(it)) users.set(it, new Set());
      users.get(it).add(m.name);
    }
  }
  const names = new Map();
  for (const tx of scene.textures) {
    const it = tx.getInternalTexture?.() ?? tx._texture;
    if (it && !names.has(it)) names.set(it, tx.name);
  }
  const textureName = (it) => {
    const n = (names.get(it) ?? it.url ?? '').replace(/^.*\/assets\//, '').replace(/\?v=[^&]*$/, '');
    if (n && !n.startsWith('data:') && !/^blob:/.test(n)) return n.slice(0, 120);
    const u = [...(users.get(it) ?? [])][0];
    return u ? `embedded in ${u}` : `(${src[it.source] ?? it.source})`;
  };
  const src = { 0: 'unknown', 1: 'url', 2: 'temp', 3: 'raw', 4: 'dynamic', 5: 'renderTarget', 6: 'multiRenderTarget', 7: 'cube', 8: 'cubeRaw', 9: 'cubePrefiltered', 10: 'raw3D', 11: 'raw2DArray', 12: 'depth', 13: 'cubeRawRGBD', 14: 'depthStencil' };
  return engine.getLoadedTexturesCache().map((it) => ({
    name: textureName(it),
    url: !!it.url,
    source: src[it.source] ?? String(it.source),
    w: it.width,
    h: it.height,
    depth: it.depth || it.baseDepth || 1,
    cube: !!it.isCube,
    format: it.format,
    type: it.type,
    compressed: !!it._compression || it.format > 0x1000 || /\.(ktx2?|dds|basis)(\?|$)/.test(it.url ?? ''),
    mips: !!it.generateMipMaps,
    samples: it.samples || 1,
    users: [...(users.get(it) ?? [])].slice(0, 12),
    nUsers: users.get(it)?.size ?? 0,
  }));
}

/** Runs in the page: the gate's counts and the counters (frames, draws) installed once. */
function pageInstall() {
  const scene = window.__cs.view.scene;
  const engine = scene.getEngine();
  const fx = engine._compiledEffects;
  const st = (window.__ab = { gate: Object.keys(fx).length, keys: new Set(Object.keys(fx)), on: false, frames: [], cams: null, draws: 0, last: 0, sample: false, sampled: [] });
  const counter = engine._drawCalls;
  const add = counter.addCount.bind(counter);
  counter.addCount = (n, f) => ((st.draws += n), add(n, f));
  let d0 = 0;
  let t0 = 0;
  scene.onBeforeRenderObservable.add(() => {
    d0 = st.draws;
    t0 = performance.now();
    st.cams = [];
  });
  scene.onAfterRenderObservable.add(() => {
    const now = performance.now();
    if (st.on) st.frames.push({ interval: st.last ? now - st.last : 0, render: now - t0, draws: st.draws - d0 });
    st.last = now;
    if (st.sample && st.cams.length) {
      st.sampled.push(st.cams);
      st.sample = false;
    }
  });
  scene.onAfterCameraRenderObservable.add(() => {
    if (!st.sample) return;
    const act = scene.getActiveMeshes();
    const mats = new Set();
    for (let i = 0; i < act.length; i++) {
      const m = act.data[i].material;
      if (!m) continue;
      if (m.subMaterials) for (const s of m.subMaterials) s && mats.add(s.name);
      else mats.add(m.name);
    }
    st.cams.push({ meshes: act.length, materials: [...mats] });
  });
  return { gate: st.gate, prewarmed: !!window.__cs.view.prewarmed };
}

// ---------- the path ----------

/** In the page: the stops (approach, covered, overhead, near, far), from the map's spawns and what the scene's rays hit. */
async function pageMakePath(spawns) {
  const scene = window.__cs.view.scene;
  const B = window.BABYLON ?? null;
  const ray = (o, d, len) => {
    const R = scene.activeCamera.getForwardRay(1).constructor;
    const V = scene.activeCamera.position.constructor;
    const r = new R(new V(o[0], o[1], o[2]), new V(d[0], d[1], d[2]), len);
    return scene.multiPickWithRay(r, (m) => m.isEnabled() && m.isVisible && m.getTotalVertices() > 0 && !/avatar|char_|sky|backdrop|water|ground_?fog|cloud/i.test(m.name)) ?? [];
  };
  void B;
  const cx = spawns.reduce((a, p) => a + p[0], 0) / spawns.length;
  const cz = spawns.reduce((a, p) => a + p[2], 0) / spawns.length;
  const cy = [...spawns.map((p) => p[1])].sort((a, b) => a - b)[Math.floor(spawns.length / 2)];
  const xs = spawns.map((p) => p[0]);
  const zs = spawns.map((p) => p[2]);
  const [x0, x1, z0, z1] = [Math.min(...xs) - 10, Math.max(...xs) + 10, Math.min(...zs) - 10, Math.max(...zs) + 10];
  // Covered: a floor with a roof 2.4–12 m above it, on the nav mesh, the one nearest the spawns' middle.
  const cands = [];
  for (let x = x0; x <= x1; x += 3)
    for (let z = z0; z <= z1; z += 3) {
      const hits = ray([x, 200, z], [0, -1, 0], 400)
        .map((h) => h.pickedPoint.y)
        .sort((a, b) => b - a);
      for (let i = 1; i < hits.length; i++) {
        const gap = hits[i - 1] - hits[i];
        if (gap >= 2.4 && gap <= 12) {
          cands.push({ x, y: hits[i], z, d: Math.hypot(x - cx, z - cz) });
          break;
        }
      }
    }
  cands.sort((a, b) => a.d - b.d || a.x - b.x || a.z - b.z);
  let covered = null;
  for (const c of cands.slice(0, 60)) {
    const at = await window.__sim.eval(((m, _me, q) => m.nav?.closestPoint?.({ x: q[0], y: q[1], z: q[2] }, { x: 1, y: 2, z: 1 }) ?? null).toString(), [c.x, c.y, c.z]);
    if (at && Math.hypot(at.x - c.x, at.z - c.z) < 1.5 && Math.abs(at.y - c.y) < 1.2) {
      covered = [at.x, at.y, at.z];
      break;
    }
  }
  if (!covered) covered = spawns.slice().sort((a, b) => Math.hypot(a[0] - cx, a[2] - cz) - Math.hypot(b[0] - cx, b[2] - cz))[0];
  const look = (p, q) => Math.atan2(q[0] - p[0], q[2] - p[2]);
  // The most open direction from the covered spot (the room's longest view), of 16.
  const openYaw = (p) => {
    let best = 0;
    let bestD = -1;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const h = ray([p[0], p[1] + 1.6, p[2]], [Math.sin(a), 0, Math.cos(a)], 60)[0];
      const d = h ? h.distance : 60;
      if (d > bestD) [best, bestD] = [a, d];
    }
    return best;
  };
  // Approach: the spawn whose distance to the covered spot is nearest 22 m, looking at it.
  const approachFrom = spawns.slice().sort((a, b) => Math.abs(Math.hypot(a[0] - covered[0], a[2] - covered[2]) - 22) - Math.abs(Math.hypot(b[0] - covered[0], b[2] - covered[2]) - 22))[0];
  // Near: the spawn nearest the middle, facing its closest wall 1.5–8 m away (a close look at a surface), of 16.
  const mid = spawns.slice().sort((a, b) => Math.hypot(a[0] - cx, a[2] - cz) - Math.hypot(b[0] - cx, b[2] - cz))[0];
  let nearYaw = 0;
  let nearD = 1e9;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const h = ray([mid[0], mid[1] + 1.6, mid[2]], [Math.sin(a), 0, Math.cos(a)], 8)[0];
    if (h && h.distance >= 1.5 && h.distance < nearD) [nearYaw, nearD] = [a, h.distance];
  }
  // Far: the two spawns farthest apart, from one looking at the other.
  let fa = spawns[0];
  let fb = spawns[0];
  for (const p of spawns) for (const q of spawns) if (Math.hypot(p[0] - q[0], p[2] - q[2]) > Math.hypot(fa[0] - fb[0], fa[2] - fb[2])) [fa, fb] = [p, q];
  const r3 = (p) => p.map((v) => Math.round(v * 100) / 100);
  return [
    { name: 'approach', pos: r3(approachFrom), yaw: round2(look(approachFrom, covered)), pitch: -0.05, note: `${Math.round(Math.hypot(approachFrom[0] - covered[0], approachFrom[2] - covered[2]))} m from the covered spot, looking at it` },
    { name: 'covered', pos: r3(covered), yaw: round2(openYaw(covered)), pitch: -0.05, note: 'under a roof 2.4–12 m up, nearest the spawns\' middle, its most open direction' },
    { name: 'overhead', pos: r3([cx, cy + 30, cz]), yaw: 0, pitch: -1.35, hold: true, note: '30 m over the spawns\' middle, looking down' },
    { name: 'near', pos: r3(mid), yaw: round2(nearYaw), pitch: -0.1, note: nearD < 1e9 ? `the middle spawn, facing a surface ${nearD.toFixed(1)} m away` : 'the middle spawn (no surface within 8 m)' },
    { name: 'far', pos: r3(fa), yaw: round2(look(fa, fb)), pitch: -0.03, note: `the longest sightline between spawns, ${Math.round(Math.hypot(fa[0] - fb[0], fa[2] - fb[2]))} m` },
  ];
  function round2(v) {
    return Math.round(v * 1000) / 1000;
  }
}

/** In the page: put the seats at a stop (seat 2 at the same place, facing the other way) and measure. */
async function pageStop([stop, settleS, measureS]) {
  const st = window.__ab;
  const slots = window.__couch?.seats?.length ? [window.__cs.slot, window.__couch.seats[0].slot] : [window.__cs.slot];
  const place = () =>
    window.__sim.eval(
      ((m, _me, a) => {
        for (const [s, q, hold] of a) {
          const c = m.slots[s];
          if (!c) continue;
          const at = hold ? null : m.nav?.closestPoint?.({ x: q[0], y: q[1], z: q[2] }, { x: 4, y: 10, z: 4 });
          c.move = { ...c.move, pos: at ? { x: at.x, y: at.y + 0.05, z: at.z } : { x: q[0], y: q[1], z: q[2] }, velY: 0, grounded: !hold };
          c.health = 100;
        }
        return 1;
      }).toString(),
      slots.map((s) => [s, stop.pos, !!stop.hold]),
    );
  const i2 = window.__couch?.seats?.[0]?.seat.input;
  const pose = async () => {
    await place();
    window.__cs.input.yaw = stop.yaw;
    window.__cs.input.pitch = stop.pitch;
    if (i2) {
      i2.yaw = stop.yaw + Math.PI;
      i2.pitch = stop.pitch;
    }
  };
  await pose();
  const holding = stop.hold ? setInterval(() => void place(), 120) : null;
  await new Promise((r) => setTimeout(r, settleS * 1000));
  await pose();
  await new Promise((r) => setTimeout(r, 1500));
  const fx0 = Object.keys(window.__cs.view.scene.getEngine()._compiledEffects).length;
  st.frames = [];
  st.last = 0;
  st.on = true;
  await new Promise((r) => setTimeout(r, measureS * 1000));
  st.on = false;
  st.sample = true;
  for (let i = 0; i < 100 && st.sample; i++) await new Promise((r) => setTimeout(r, 50));
  const cams = st.sampled.pop() ?? [];
  const pos = window.__cs.view.seats.map((x) => x.camera.globalPosition);
  if (holding) clearInterval(holding);
  return {
    frames: st.frames.slice(1),
    cams,
    off: Math.round(Math.hypot(pos[0].x - stop.pos[0], pos[0].z - stop.pos[2]) * 10) / 10,
    camY: Math.round(pos[0].y * 10) / 10,
    shadersDuring: Object.keys(window.__cs.view.scene.getEngine()._compiledEffects).length - fx0,
  };
}

// ---------- one run ----------

async function oneRun(browser, o, path, mapJson) {
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h } });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
      localStorage.setItem('tiletrigger.frameCap', '0');
      localStorage.setItem('tiletrigger.renderScale', 'sharp');
    } catch {}
  }, o.quality);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  const t0 = Date.now();
  await page.goto(`${o.client}/?test=1&seed=${o.seed}&god=1&offline=${o.map}&gamemode=core.tdm&bots=1&seats=${o.views}`);
  await page.waitForFunction((two) => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && (!two || window.__couch?.seats?.[0]?.slot >= 0), o.views > 1, { timeout: 1500000, polling: 1000 });
  const loadS = Math.round((Date.now() - t0) / 1000);
  const log = (m) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${m}`);
  log('in play');
  const gate = await page.evaluate(pageInstall);
  // Nobody else (as split-shots): the bot out for good, our seats unhurt.
  await page.evaluate(async () => {
    const slots = window.__couch?.seats?.length ? [window.__cs.slot, window.__couch.seats[0].slot] : [window.__cs.slot];
    await window.__sim.eval(
      ((m, _me, keep) => {
        for (const c of m.slots) if (c && !keep.includes(c.slot) && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
        for (const s of keep) if (m.slots[s]) m.slots[s].invulnerable = true;
        return 1;
      }).toString(),
      slots,
    );
  });
  // The warm-up (view.prewarm) finished before the path: what's built on the path is then what it doesn't cover.
  const tw = Date.now();
  await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 600000, polling: 1000 }).catch(() => {});
  const warmS = Math.round((Date.now() - tw) / 1000);
  log('warm-up done');
  for (let calm = 0, t1 = Date.now(); calm < 2 && Date.now() - t1 < 10 * 60 * 1000; ) {
    const t = Date.now();
    await page.evaluate(() => 1);
    calm = Date.now() - t < 3000 ? calm + 1 : 0;
    if (calm < 2) await sleep(3000);
  }
  log('settled');
  const afterWarm = await page.evaluate(() => Object.keys(window.__cs.view.scene.getEngine()._compiledEffects).length);
  if (!path) {
    const spawns = mapJson.entities.filter((e) => e.kind === 'spawn').map((e) => e.position);
    path = await page.evaluate(pageMakePath, spawns);
  }
  await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf { display: none !important; }' });
  const stops = [];
  for (const stop of path) {
    const r = await page.evaluate(pageStop, [stop, o.settle, o.measure]);
    log(`${stop.name}: ${r.frames.length} frames`);
    if (r.off > 4) console.log(`  MOVED: ${stop.name}: the first camera is ${r.off} m from its stop`);
    if (o.shots) await page.screenshot({ path: `${o.shots}/${o.map}-${o.quality}-${o.views}v-${stop.name}.jpg`, quality: 80 });
    stops.push({ name: stop.name, ...r });
  }
  const textures = (await page.evaluate(pageTextures)).map((t) => ({ ...t, bytes: textureBytes(t) }));
  const end = await page.evaluate(() => ({ fx: Object.keys(window.__cs.view.scene.getEngine()._compiledEffects).length, prewarmed: window.__cs.view.prewarmed, materials: window.__cs.view.scene.materials.length, meshes: window.__cs.view.scene.meshes.length }));
  await ctx.close();
  return { path, run: summariseRun({ loadS, warmS, gate, afterWarm, end, stops, textures }) };
}

function summariseRun({ loadS, warmS, gate, afterWarm, end, stops, textures }) {
  const frames = stops.flatMap((s) => s.frames);
  const intervals = frames.map((f) => f.interval).filter((x) => x > 0);
  const draws = frames.map((f) => f.draws);
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const files = textures.filter((t) => t.source !== 'renderTarget' && t.source !== 'multiRenderTarget' && t.source !== 'depth' && t.source !== 'depthStencil');
  const byMaterial = {};
  for (const t of files)
    for (const m of t.users) {
      byMaterial[m] ??= { bytes: 0, textures: 0 };
      byMaterial[m].bytes += t.bytes;
      byMaterial[m].textures++;
    }
  const bySource = {};
  for (const t of textures) bySource[t.source] = (bySource[t.source] ?? 0) + t.bytes;
  return {
    loadS,
    warmS,
    shaders: { atGate: gate.gate, prewarmedAtGate: gate.prewarmed, afterWarmUp: afterWarm, atEnd: end.fx, builtAfterGate: end.fx - gate.gate, builtOnPath: end.fx - afterWarm, warmUp: end.prewarmed },
    scene: { materials: end.materials, meshes: end.meshes },
    textures: {
      count: textures.length,
      bytes: sum(textures.map((t) => t.bytes)),
      bytesNoTargets: sum(files.map((t) => t.bytes)),
      bySource,
      top: [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 25).map((t) => ({ name: t.name, bytes: t.bytes, size: `${t.w}x${t.h}${t.cube ? ' cube' : ''}${t.depth > 1 ? `x${t.depth}` : ''}`, format: t.format, type: t.type, compressed: t.compressed, mips: t.mips, users: t.users })),
      byMaterial: Object.fromEntries(Object.entries(byMaterial).sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 25)),
    },
    intervals: intervals.map((x) => round(x)),
    frames: { n: intervals.length, p50: round(quantile(intervals, 0.5)), p95: round(quantile(intervals, 0.95)), p99: round(quantile(intervals, 0.99)), renderP50: round(quantile(frames.map((f) => f.render), 0.5)) },
    draws: { median: median(draws), max: Math.max(0, ...draws) },
    stops: stops.map((s) => ({
      name: s.name,
      off: s.off,
      camY: s.camY,
      frames: s.frames.length,
      p50: round(quantile(s.frames.map((f) => f.interval), 0.5)),
      p95: round(quantile(s.frames.map((f) => f.interval), 0.95)),
      drawsMedian: median(s.frames.map((f) => f.draws)),
      drawsMax: Math.max(0, ...s.frames.map((f) => f.draws)),
      meshes: s.cams.map((c) => c.meshes),
      materials: s.cams.map((c) => c.materials.length),
      shadersDuring: s.shadersDuring,
    })),
    activeMaterials: [...new Set(stops.flatMap((s) => s.cams.flatMap((c) => c.materials)))].length,
  };
}

/** The repeats' median, and min–max as the spread, for the numbers compared. */
export function headline(runs) {
  const pick = {
    'texture MB': (r) => r.textures.bytes / 1e6,
    'texture MB (no render targets)': (r) => r.textures.bytesNoTargets / 1e6,
    textures: (r) => r.textures.count,
    'draws median': (r) => r.draws.median,
    'draws max': (r) => r.draws.max,
    'active meshes (sum of stops, all views)': (r) => r.stops.reduce((a, s) => a + s.meshes.reduce((x, y) => x + y, 0), 0),
    'active materials (union over the path)': (r) => r.activeMaterials,
    'scene materials': (r) => r.scene.materials,
    'scene meshes': (r) => r.scene.meshes,
    'shaders at gate': (r) => r.shaders.atGate,
    'shaders built after gate': (r) => r.shaders.builtAfterGate,
    'shaders built on the path (after warm-up)': (r) => r.shaders.builtOnPath,
    'frame p50 ms': (r) => r.frames.p50,
    'frame p95 ms': (r) => r.frames.p95,
    'frame p99 ms': (r) => r.frames.p99,
  };
  const out = {};
  for (const [k, f] of Object.entries(pick)) {
    const xs = runs.map(f);
    out[k] = { median: round(median(xs), 2), min: round(Math.min(...xs), 2), max: round(Math.max(...xs), 2) };
  }
  return out;
}

// ---------- diff and tables ----------

export function diff(a, b) {
  const ha = a.headline;
  const hb = b.headline;
  const rows = [];
  for (const k of Object.keys(ha)) {
    if (!hb[k]) continue;
    const d = hb[k].median - ha[k].median;
    const spread = Math.max(ha[k].max - ha[k].min, hb[k].max - hb[k].min);
    rows.push({ metric: k, before: ha[k].median, after: hb[k].median, delta: round(d, 2), spread: round(spread, 2), beyondSpread: Math.abs(d) > spread });
  }
  return rows;
}

function printDiff(a, b) {
  const same = ['map', 'quality', 'views', 'seed', 'size'].filter((k) => a[k] !== b[k]);
  if (same.length) console.log(`NOT COMPARABLE: ${same.map((k) => `${k} ${a[k]} vs ${b[k]}`).join(', ')}`);
  if (JSON.stringify(a.path) !== JSON.stringify(b.path)) console.log('NOT COMPARABLE: the paths differ (pass --path)');
  console.log(`${a.map} · ${a.quality} · ${a.views} view(s): ${a.commit} -> ${b.commit}`);
  console.log('| metric | before | after | change | spread | beyond spread |\n|---|---|---|---|---|---|');
  for (const r of diff(a, b)) console.log(`| ${r.metric} | ${r.before} | ${r.after} | ${r.delta > 0 ? '+' : ''}${r.delta} | ${r.spread} | ${r.beyondSpread ? 'yes' : ''} |`);
  const ta = new Map(a.runs[0].textures.top.map((t) => [t.name, t.bytes]));
  const nw = b.runs[0].textures.top.filter((t) => !ta.has(t.name));
  if (nw.length) console.log(`\nnew among the top textures: ${nw.map((t) => `${t.name} ${(t.bytes / 1e6).toFixed(2)} MB`).join(', ')}`);
}

function printTable(files) {
  const all = files.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const f = (h) => (h.min === h.max ? `${h.median}` : `${h.median} (${h.min}–${h.max})`);
  const keys = ['texture MB', 'texture MB (no render targets)', 'draws median', 'draws max', 'active materials (union over the path)', 'active meshes (sum of stops, all views)', 'shaders at gate', 'shaders built after gate', 'shaders built on the path (after warm-up)', 'frame p50 ms', 'frame p95 ms', 'frame p99 ms'];
  console.log(`| run | ${keys.join(' | ')} |\n|---|${keys.map(() => '---').join('|')}|`);
  for (const r of all) console.log(`| ${r.map} · ${r.quality} · ${r.views}v (${r.runs.length}×) | ${keys.map((k) => f(r.headline[k])).join(' | ')} |`);
}

// ---------- main ----------

async function main() {
  const a = parseArgs(process.argv.slice(2));
  if (a.diff) {
    const [x, y] = [a.diff, a._[0]];
    printDiff(JSON.parse(readFileSync(x, 'utf8')), JSON.parse(readFileSync(y, 'utf8')));
    return;
  }
  if (a.table) {
    printTable([a.table, ...a._]);
    return;
  }
  const map = a.map ?? 'step_temple';
  const [w, h] = String(a.size ?? '960x540').split('x').map(Number);
  const o = {
    map,
    quality: a.quality ?? 'medium',
    views: Number(a.views ?? 1),
    seed: Number(a.seed ?? 1),
    repeats: Number(a.repeats ?? 3),
    settle: Number(a.settle ?? 8),
    measure: Number(a.measure ?? 8),
    w,
    h,
    port: String(a.port ?? 4337),
    shots: a.shots ?? null,
  };
  o.client = `http://127.0.0.1:${o.port}`;
  if (o.shots) mkdirSync(o.shots, { recursive: true });
  const pathFile = a.path ?? `${ROOT}docs/perf/2026-12-18-art-baseline/path-${map}.json`;
  let path = existsSync(pathFile) ? JSON.parse(readFileSync(pathFile, 'utf8')) : null;
  const mapJson = JSON.parse(readFileSync(`${ROOT}maps/${map}.json`, 'utf8'));
  const { chromium } = await import('playwright');
  const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', o.port, '--strictPort', '--host', '127.0.0.1', ...(a.dist ? ['--outDir', a.dist] : [])], { stdio: 'ignore', detached: true, cwd: ROOT });
  const stop = () => {
    try {
      process.kill(-server.pid);
    } catch {}
  };
  process.on('exit', stop);
  process.on('SIGINT', () => process.exit(130));
  for (let i = 0; i < 120; i++) {
    if (await fetch(o.client).then((r) => r.ok, () => false)) break;
    await sleep(250);
  }
  const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const runs = [];
  for (let i = 0; i < o.repeats; i++) {
    const r = await oneRun(browser, { ...o, shots: i === 0 ? o.shots : null }, path, mapJson);
    if (!path) {
      path = r.path;
      mkdirSync(dirname(pathFile), { recursive: true });
      writeFileSync(pathFile, JSON.stringify(path, null, 1) + '\n');
      console.log(`path written: ${pathFile}`);
    }
    runs.push(r.run);
    console.log(`${map} ${o.quality} ${o.views}v run ${i + 1}: load ${r.run.loadS} s, warm ${r.run.warmS} s, textures ${(r.run.textures.bytes / 1e6).toFixed(1)} MB, draws ${r.run.draws.median}/${r.run.draws.max}, shaders gate ${r.run.shaders.atGate} +${r.run.shaders.builtAfterGate} (path ${r.run.shaders.builtOnPath}), frame ${r.run.frames.p50}/${r.run.frames.p95}/${r.run.frames.p99} ms`);
  }
  await browser.close();
  stop();
  let commit = '';
  try {
    commit = (await new Promise((res) => {
      const p = spawn('git', ['rev-parse', '--short=10', 'HEAD'], { cwd: ROOT });
      let s = '';
      p.stdout.on('data', (d) => (s += d));
      p.on('close', () => res(s.trim()));
    }));
  } catch {}
  const pooled = runs.flatMap((r) => r.intervals);
  const out = { tool: 'art-baseline', version: 1, when: new Date().toISOString(), commit, map, quality: o.quality, views: o.views, seed: o.seed, size: `${w}x${h}`, settleS: o.settle, measureS: o.measure, renderer: 'SwiftShader (software)', path, headline: headline(runs), pooledFrames: { n: pooled.length, p50: round(quantile(pooled, 0.5)), p95: round(quantile(pooled, 0.95)), p99: round(quantile(pooled, 0.99)) }, runs };
  const file = a.out ?? `${ROOT}docs/perf/2026-12-18-art-baseline/${map}-${o.quality}-${o.views}v.json`;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  console.log(`written: ${file}`);
  process.exit(0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
