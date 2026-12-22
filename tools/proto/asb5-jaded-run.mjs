// PROTO AS-B5/B6 JADE-D (independent review, never merged): one page load of the review map maps/asb5_jaded.json
// (tools/proto/asb5-jaded-fixture.mjs on, then pnpm build) through the client's own renderer, and the pictures and
// counts of the parts asked for. One call is one load, so one turn on a shared machine. Software (SwiftShader):
// counts, bytes and pictures carry over to real machines, milliseconds do not.
//   node tools/proto/asb5-jaded-run.mjs --out <dir> --q low|medium|high [--seats 1|2] [--hour 12|7.5|23]
//        [--serve mix|0|c|d] [--parts walls,inside,outside,strafe,fighter,pair,cost] [--houses o0,od] [--looks a,b]
//        [--tag name] [--port 4347] [--size 1280x720]
// --serve: the built map chunk is served with the houses as built (mix: o0 oc od ob i0 ic id) or with every house in
// one version (0 plain, c cornice alone, d look D); --hour rewrites the map's hour (built as 12.25, day cycle off).
// Every picture is the canvas itself, read in the same task as its own scene.render() (PNG, no HUD), with a .json
// beside it: cameras, exposure, and the screen boxes of the wall regions (tools/proto/asb5-jaded-analyse.py reads both).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const OUT = a.out, Q = a.q ?? 'high', SEATS = Number(a.seats ?? 1), HOUR = a.hour ?? '12', SERVE = a.serve ?? 'mix';
const PARTS = String(a.parts ?? 'walls').split(','), PORT = Number(a.port ?? 4347);
const [W, H] = String(a.size ?? '1280x720').split('x').map(Number);
const TAG = a.tag ?? `${Q}-s${SEATS}-h${HOUR}-${SERVE}`;
const ROOT = new URL('../../', import.meta.url).pathname;
const ASSETS = `${ROOT}packages/client/dist/assets/`;
const CHUNK = ASSETS + readdirSync(ASSETS).find((f) => /^asb5_jaded-.*\.js$/.test(f));
const BUILT = readFileSync(CHUNK, 'utf8');
if ((BUILT.match(/proto_jd_[oi][0cdb]/g) ?? []).length !== 7) throw new Error('the map chunk does not hold the seven houses');
if ((BUILT.match(/12\.25/g) ?? []).length !== 1) throw new Error('the map chunk does not hold the hour once');
writeFileSync(CHUNK, BUILT.replace(/proto_jd_([oi])[0cdb]/g, (s, w) => (SERVE === 'mix' ? s : `proto_jd_${w}${SERVE}`)).replace('12.25', HOUR));
process.on('exit', () => writeFileSync(CHUNK, BUILT));
process.on('SIGTERM', () => process.exit(143));
process.on('SIGINT', () => process.exit(130));
mkdirSync(OUT, { recursive: true });
const web = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-web.pid, 'SIGTERM'); } catch {} });
await sleep(5000);
const T0 = Date.now();
const log = (m) => console.log(`[${TAG} ${Math.round((Date.now() - T0) / 1000)} s] ${m}`);

// ---- The houses (maps/asb5_jaded.json): house c stands on bays 10c..10c+2 by 0..1, 4 m a bay. ----
const HOUSES = ['o0', 'oc', 'od', 'ob', 'i0', 'ic', 'id'];
const ONLY = a.houses ? String(a.houses).split(',') : null;
/** Outer faces (m): west, east, south, north; the wall is THICK thick. Filled in from the map (see the doc). */
const GEO = { x0: -4, z0: -4, w: 12, d: 8, thick: 0.3 };
const geo = (k) => { const c = HOUSES.indexOf(k); const xW = c * 40 + GEO.x0; return { xW, xE: xW + GEO.w, zS: GEO.z0, zN: GEO.z0 + GEO.d, xC: xW + GEO.w / 2, zC: GEO.z0 + GEO.d / 2 }; };
/** Where the pier between the window and the door stands (m east of the west face), and how wide a strip of it is read. */
const PIER = { u: 4, half: 0.3 };
/** The crate against the south wall by the west corner: its middle (m east of the west face) and its height. */
const CRATE = { u: 0.6, h: 1.3 };
/** Heights read on a wall (m over the floor): the damp foot, the tide line's fade, the wall above it, the wall's middle, under the band, the band, the cornice. */
const BANDS = [['foot', 0.05, 0.35], ['tide', 0.42, 0.6], ['above', 0.7, 1.0], ['mid', 1.4, 2.4], ['under', 2.6, 2.95], ['band', 3.02, 3.48], ['cornice', 3.52, 3.7]];
const regions = (k, wall) => {
  const g = geo(k);
  // A quad on a wall face: two ends along the wall and a height range.
  const q = (id, p0, p1, y0, y1) => ({ id: `${wall}-${id}`, pts: [[...p0, y0], [...p1, y0], [...p0, y1], [...p1, y1]].map(([x, z, y]) => [x, y, z]) });
  const out = [];
  for (const [id, y0, y1] of BANDS) {
    if (wall === 'S') {
      const narrow = ['foot', 'tide', 'above', 'mid', 'under'].includes(id);
      out.push(q(id, [g.xW + (narrow ? PIER.u - PIER.half : 0.6), g.zS], [g.xW + (narrow ? PIER.u + PIER.half : GEO.w - 0.6), g.zS], y0, y1));
    } else if (wall === 'N') out.push(q(id, [g.xW + 1, g.zN], [g.xE - 1, g.zN], y0, y1));
    else if (wall === 'E') out.push(q(id, [g.xE, g.zS + 1], [g.xE, g.zN - 1], y0, y1));
    else out.push(q(id, [g.xW, g.zS + 1], [g.xW, g.zN - 1], y0, y1));
  }
  return out;
};
const EYE = 1.6;
const views = (k) => {
  const g = geo(k);
  const door = g.xW + 6;
  return {
    near: { pos: [door - 1, 0, g.zS - 6], look: [door - 1, EYE + 0.85, g.zS], walls: ['S'] },
    far: { pos: [door, 0, g.zS - 18], look: [door, EYE + 0.36, g.zS], walls: ['S'] },
    range: { pos: [door, 0, g.zS - 30], look: [door, EYE + 0.3, g.zS], walls: ['S'] },
    corner: { pos: [g.xE + 7, 0, g.zS - 7], look: [g.xE, 2.2, g.zS], walls: ['S', 'E'] },
    cornerw: { pos: [g.xW - 7, 0, g.zS - 7], look: [g.xW, 2.2, g.zS], walls: ['S', 'W'] },
    east: { pos: [g.xE + 9, 0, g.zC], look: [g.xE, 2.0, g.zC], walls: ['E'] },
    north: { pos: [g.xC, 0, g.zN + 10], look: [g.xC, 2.0, g.zN], walls: ['N'] },
    // Inside, 1.2 m from the wall behind the camera, looking at the opposite wall a little upward (the band and the ceiling's edge).
    inS: { pos: [g.xC, 0, g.zN - 1.5], look: [g.xC, 2.3, g.zS], walls: [] },
    inN: { pos: [g.xC, 0, g.zS + 1.5], look: [g.xC, 2.3, g.zN], walls: [] },
    inE: { pos: [g.xW + 1.5, 0, g.zC], look: [g.xE, 2.3, g.zC], walls: [] },
    inW: { pos: [g.xE - 1.5, 0, g.zC], look: [g.xW, 2.3, g.zC], walls: [] },
    // Inside, at the corners where two walls and the ceiling meet (sun lines would show here first).
    inSE: { pos: [g.xC - 1, 0, g.zC + 1], look: [g.xE - 0.3, 3.2, g.zS + 0.3], walls: [] },
    inSW: { pos: [g.xC + 1, 0, g.zC + 1], look: [g.xW + 0.3, 3.2, g.zS + 0.3], walls: [] },
    inNE: { pos: [g.xC - 1, 0, g.zC - 1], look: [g.xE - 0.3, 3.2, g.zN - 0.3], walls: [] },
    inFoot: { pos: [g.xC, 0, g.zC], look: [g.xE - 0.3, 0.2, g.zN - 0.3], walls: [] },
  };
};
const aim = (v) => { const dx = v.look[0] - v.pos[0], dy = v.look[1] - (v.pos[1] + EYE), dz = v.look[2] - v.pos[2]; return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };

// ---- In the page ----
/** Puts seat i (0 the first player, 1 the couch's second) on a place, facing yaw/pitch, and keeps it there. */
async function pagePlace([i, s]) {
  const seat = i === 0 ? { slot: window.__cs.slot, input: window.__cs.input } : { slot: window.__couch.seats[i - 1].seat.slot, input: window.__couch.seats[i - 1].seat.input };
  const set = () => window.__sim.eval(((m, _me, a) => { const c = m.slots[a.slot]; if (c) { c.move = { ...c.move, pos: { x: a.p[0], y: a.p[1], z: a.p[2] }, velY: 0, grounded: true }; c.health = 100; } return 1; }).toString(), { slot: seat.slot, p: s.pos });
  await set();
  window.__aims ??= {};
  window.__aims[i] = { seat, yaw: s.yaw, pitch: s.pitch };
  if (!window.__aimHold) window.__aimHold = setInterval(() => { for (const x of Object.values(window.__aims)) { x.seat.input.yaw = x.yaw; x.seat.input.pitch = x.pitch; } }, 30);
  seat.input.yaw = s.yaw; seat.input.pitch = s.pitch;
  window.__holds ??= {};
  if (window.__holds[i]) clearInterval(window.__holds[i]);
  window.__holds[i] = setInterval(() => void set(), 100);
  return 1;
}
/** Waits until every view's camera and the exposure stand still (the eye adapts over a second or two). */
async function pageSettle(min) {
  const v = window.__cs.view, sc = v.scene;
  const cams = () => (sc.activeCameras?.length ? sc.activeCameras : [sc.activeCamera]).filter((c) => !c.name?.includes?.('view')).map((c) => [c.globalPosition.x, c.globalPosition.y, c.globalPosition.z, ...c.getForwardRay(1).direction.asArray()]);
  const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); });
  let last = null, calm = 0, n = 0;
  for (; n < 60 && calm < (min ?? 3); n++) {
    await frames(2); await new Promise((r) => setTimeout(r, 200));
    const now = [...cams().flat(), sc.imageProcessingConfiguration.exposure * 20];
    calm = last && now.length === last.length && now.every((x, j) => Math.abs(x - last[j]) < 0.004) ? calm + 1 : 0;
    last = now;
  }
  return n;
}
/** Draws a frame and returns it as a PNG (base64), with the cameras and the screen boxes of the regions given. */
async function pageGrab([regions, zeroTime]) {
  const v = window.__cs.view, sc = v.scene, eng = sc.getEngine(), cv = eng.getRenderingCanvas();
  if (zeroTime) { sc.useConstantAnimationDeltaTime = true; sc.constantAnimationDeltaTime = 0; }
  sc.render();
  const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height;
  c2.getContext('2d').drawImage(cv, 0, 0);
  const png = c2.toDataURL('image/png').slice(22);
  const w = eng.getRenderWidth(), h = eng.getRenderHeight();
  const all = sc.activeCameras?.length ? sc.activeCameras : [sc.activeCamera];
  // One entry per view: cameras that share a viewport with an earlier one (the weapon's overlay) are left out.
  const seen = new Set();
  const cams = all.filter((c) => { const vp = c.viewport; const key = [vp.x, vp.y, vp.width, vp.height].join(); if (seen.has(key)) return false; seen.add(key); return true; });
  const V = cams[0].position.constructor, M = cams[0].getWorldMatrix().constructor;
  const meta = cams.map((cam) => {
    const vp = cam.viewport.toGlobal(w, h);
    const tm = cam.getViewMatrix().multiply(cam.getProjectionMatrix());
    const boxes = (regions ?? []).map((r) => {
      const pts = r.pts.map(([x, y, z]) => V.Project(new V(x, y, z), M.Identity(), tm, vp));
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      return { id: r.id, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), behind: pts.some((p) => p.z < 0 || p.z > 1) };
    });
    const p = cam.globalPosition, d = cam.getForwardRay(1).direction;
    return { name: cam.name, rect: [vp.x, h - vp.y - vp.height, vp.width, vp.height], pos: [p.x, p.y, p.z].map((x) => +x.toFixed(3)), dir: [d.x, d.y, d.z].map((x) => +x.toFixed(3)), fov: cam.fov, boxes };
  });
  return { png, meta: { size: [cv.width, cv.height], exposure: sc.imageProcessingConfiguration.exposure, views: meta } };
}
/** The fighter's meshes painted flat magenta (its outline, to the pixel), hidden, or as they are. */
async function pageFighterPaint([slot, mode]) {
  const v = window.__cs.view, sc = v.scene;
  const av = v.avatars?.get?.(slot);
  if (!av) return { error: 'no avatar' };
  const meshes = av.root.getChildMeshes(false).filter((m) => m.getTotalVertices?.() > 0);
  window.__paint ??= { saved: new Map(), flat: null };
  const P = window.__paint;
  if (!P.flat) {
    const any = sc.materials[0];
    const Std = sc.materials.find((m) => m.getClassName?.() === 'StandardMaterial')?.constructor;
    if (!Std) return { error: 'no StandardMaterial class in the scene', classes: [...new Set(sc.materials.map((m) => m.getClassName?.()))] };
    P.flat = new Std('asb5-jaded-flat', sc);
    P.flat.disableLighting = true;
    P.flat.emissiveColor = new (any.emissiveColor ?? sc.clearColor).constructor(0, 0, 0);
    P.flat.emissiveColor.set ? P.flat.emissiveColor.set(1, 0, 1) : Object.assign(P.flat.emissiveColor, { r: 1, g: 0, b: 1 });
    P.flat.diffuseColor = P.flat.emissiveColor.clone(); P.flat.diffuseColor.set(0, 0, 0);
    P.flat.specularColor = P.flat.diffuseColor.clone();
    P.flat.fogEnabled = false;
  }
  // Marks over its head (a team disc, a name) are not its body: off for all three pictures.
  for (const extra of [av.tag?.node, av.rankHalo, av.aura, av.crown]) if (extra) extra.setEnabled?.(false);
  const restore = () => { for (const [m, s] of P.saved) { m.material = s.material; m.isVisible = s.isVisible; } P.saved.clear(); };
  restore();
  if (mode === 'as-is') return { meshes: meshes.length, visible: meshes.filter((m) => m.isVisible && m.isEnabled()).length, names: meshes.slice(0, 12).map((m) => `${m.name}${m.skeleton ? '*' : ''}${m.isVisible && m.isEnabled() ? '' : '(off)'}`), tag: !!av.tag };
  for (const m of meshes) { P.saved.set(m, { material: m.material, isVisible: m.isVisible }); if (mode === 'flat') m.material = P.flat; else m.isVisible = false; }
  if (mode === 'flat') for (const m of meshes) if (m.isVisible && m.isEnabled()) await P.flat.forceCompilationAsync(m, { useInstances: m.hasInstances || m.hasThinInstances }).catch(() => {});
  return { meshes: meshes.length };
}
/** Programs, materials, textures, and texture and geometry memory of the whole scene. */
async function pageCost() {
  const sc = window.__cs.view.scene, eng = sc.getEngine();
  let tex = 0;
  for (const t of sc.textures) {
    const s = t.getSize?.() ?? { width: 0, height: 0 };
    const it = t._texture ?? t.getInternalTexture?.();
    const depth = it?.depth || it?.baseDepth || 1;
    tex += s.width * s.height * 4 * depth * (t.isCube ? 6 : 1) * (it?.generateMipMaps === false ? 1 : 4 / 3);
  }
  let geo = 0, verts = 0, idx = 0;
  for (const gm of sc.geometries ?? []) {
    for (const kind of gm.getVerticesDataKinds?.() ?? []) { try { const d = gm.getVertexBuffer(kind)?.getData(); if (d) geo += d.byteLength ?? d.length * 4; } catch {} }
    verts += gm.getTotalVertices?.() ?? 0;
    const i = gm.getIndices?.(false, false); if (i) { geo += i.length * (i instanceof Uint16Array ? 2 : 4); idx += i.length; }
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  return { meshes: sc.meshes.length, materials: sc.materials.length, textures: sc.textures.length, programs: Object.keys(eng._compiledEffects ?? {}).length, textureMiB: r2(tex / 1048576), geometryMiB: r2(geo / 1048576), vertices: verts, triangles: idx / 3 };
}
/** Draw calls and triangles per frame, over n frames (every view of the frame together). */
async function pageDraws(n) {
  const sc = window.__cs.view.scene, eng = sc.getEngine();
  let frame = 0; const per = [], tris = [];
  const wrap = (name) => {
    const o = eng[name];
    if (!o) return null;
    eng[name] = function (...x) { if (frame > 0) per[frame - 1] = (per[frame - 1] ?? 0) + 1; return o.apply(this, x); };
    return () => { eng[name] = o; };
  };
  const un = ['drawElementsType', 'drawArraysType', 'drawUnIndexed', 'draw'].map(wrap).filter(Boolean);
  const obs = sc.onAfterRenderObservable.add(() => { if (frame > 0) tris[frame - 1] = (tris[frame - 1] ?? 0) + sc.getActiveIndices() / 3; });
  await new Promise((r) => { const f = () => { frame++; if (frame > n) r(1); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  un.forEach((u) => u());
  sc.onAfterRenderObservable.remove(obs);
  const med = (x) => [...x].sort((p, q) => p - q)[Math.floor(x.length / 2)];
  return { draws: med(per), triangles: Math.round(med(tris)), activeMeshes: sc.getActiveMeshes().length };
}

// ---- The load ----
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H } });
await ctx.addInitScript((g) => { try { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp'); localStorage.setItem('tiletrigger.setup', '1'); } catch {} }, Q);
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log(`  page error: ${e.message}`); });
await page.goto(`http://127.0.0.1:${PORT}/?test=1&seed=1&god=1&offline=asb5_jaded&gamemode=core.tdm&bots=1${SEATS > 1 ? `&seats=${SEATS}` : '&seats=1'}`);
await page.waitForFunction((n) => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && (n < 2 || window.__couch?.seats?.[0]?.seat?.local?.alive), SEATS, { timeout: 900000, polling: 500 });
log('playing');
const sim = (fn, arg) => page.evaluate(([s, x]) => window.__sim.eval(s, x), [fn.toString(), arg]);
const keep = await page.evaluate(() => [window.__cs.slot, ...(window.__couch?.seats ?? []).map((s) => s.seat.slot)]);
// One bot stays as the fighter, held (it takes no step and fires nothing of its own); the others leave.
const info = await sim((m, _me, keep) => {
  let fighter = null;
  for (const c of m.slots) {
    if (!c) continue;
    if (keep.includes(c.slot)) { c.invulnerable = true; continue; }
    if (fighter === null && c.bot && c.alive) {
      fighter = c.slot; c.invulnerable = true;
      c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: c.queue.fire ?? 0, yaw: c.queue.yaw ?? Math.PI, pitch: 0 })));
      c.queue.held = true;
      c.move = { ...c.move, pos: { x: -30, y: 0, z: 30 }, velY: 0, grounded: true };
    } else if (c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
  }
  const f = fighter === null ? null : m.slots[fighter];
  return { fighter, look: f?.look, faction: f?.faction, mine: m.slots[keep[0]]?.faction, size: f?.size };
}, keep);
log(`fighter ${JSON.stringify(info)}`);
await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 600000, polling: 500 }).catch(() => log('warm-up not done in 10 min'));
const warm = await page.evaluate(() => window.__cs.view.prewarmed && { ms: window.__cs.view.prewarmed.ms, shaders: window.__cs.view.prewarmed.shaders });
log(`warmed ${JSON.stringify(warm)} (software)`);
await page.evaluate((q) => {
  const v = window.__cs.view;
  v.setWeather?.({ fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 }, q);
  // The first-person weapon and the players' own bodies are hidden; the fighter (window.__fighter) is not.
  v.scene.onBeforeRenderObservable.add(() => {
    const keepRoot = window.__fighter != null ? v.avatars?.get?.(window.__fighter)?.root : null;
    for (const m of v.scene.meshes) if (m.skeleton && m.isVisible && !(keepRoot && m.isDescendantOf(keepRoot))) m.isVisible = false;
    for (const cam of v.scene.cameras) for (const m of cam.getChildMeshes(false)) if (m.isVisible) m.isVisible = false;
  });
}, Q);
const cost0 = await page.evaluate(pageCost);
const results = { tag: TAG, quality: Q, seats: SEATS, hour: HOUR, serve: SERVE, size: [W, H], warm, fighter: info, costAfterWarmup: cost0, shots: [], views: [], strafe: [], fighterShots: [] };
const FILE = `${OUT}/${TAG}.json`;
const save = () => writeFileSync(FILE, JSON.stringify({ ...results, errs }, null, 1));
const place = async (i, v, min) => { const s = { pos: v.pos, ...aim(v) }; await page.evaluate(pagePlace, [i, s]); };
const settle = (min) => page.evaluate(pageSettle, min);
const grab = async (name, regs, zeroTime = false) => {
  const r = await page.evaluate(pageGrab, [regs, zeroTime]);
  writeFileSync(`${OUT}/${TAG}-${name}.png`, Buffer.from(r.png, 'base64'));
  writeFileSync(`${OUT}/${TAG}-${name}.json`, JSON.stringify(r.meta));
  return r.meta;
};
const houses = (def) => (ONLY ?? def);
const regsOf = (k, v) => v.walls.flatMap((w) => regions(k, w));
const PARK = { pos: [-30, 0, -45], look: [-30, 1.6, 0] };
const park = async (i) => place(i, PARK);

async function tour(part, names, def) {
  for (const k of houses(def)) for (const n of names) {
    const v = views(k)[n];
    await place(0, v);
    const loops = await settle();
    const meta = await grab(`${n}-${k}`, regsOf(k, v));
    results.shots.push({ part, house: k, view: n, loops, exposure: meta.exposure });
    log(`${n}-${k} exposure ${meta.exposure.toFixed(3)} after ${loops} looks`);
  }
  save();
}
if (SEATS > 1) await place(1, { pos: [-30, 0, -55], look: [-60, 1.6, -55] });
if (PARTS.includes('walls')) await tour('walls', ['near', 'far'], HOUSES);
if (PARTS.includes('outside')) await tour('outside', ['corner', 'north', 'east', 'range'], ['o0', 'od', 'ob', 'i0', 'id']);
if (PARTS.includes('inside')) await tour('inside', ['inS', 'inE', 'inN', 'inW', 'inSE', 'inSW', 'inNE', 'inFoot'], ['o0', 'od', 'i0', 'id']);

// The camera moved slowly sideways: 16 steps of 4 cm at 6 m and at 18 m (the band and the foot, step by step).
if (PARTS.includes('strafe')) {
  for (const k of houses(['o0', 'od'])) for (const n of ['near', 'far']) {
    const v = views(k)[n];
    for (let s = 0; s < 16; s++) {
      await place(0, { ...v, pos: [v.pos[0] + s * 0.04, v.pos[1], v.pos[2]], look: [v.look[0] + s * 0.04, v.look[1], v.look[2]] });
      await settle(s ? 2 : 3);
      await grab(`strafe-${n}-${k}-${String(s).padStart(2, '0')}`, regsOf(k, v));
    }
    results.strafe.push({ house: k, view: n, steps: 16, step: 0.04 });
    log(`strafe ${n}-${k}`);
    save();
  }
}

// Draws and triangles per frame at each house's stops, and the whole scene's totals.
if (PARTS.includes('cost')) {
  for (const k of houses(SERVE === 'mix' ? HOUSES : ['od', 'id'])) for (const n of SEATS > 1 ? ['near'] : ['near', 'far', 'inS']) {
    const v = views(k)[n];
    await place(0, v);
    if (SEATS > 1) await place(1, views(k).far);
    await settle();
    const d = await page.evaluate(pageDraws, 6);
    results.views.push({ house: k, view: SEATS > 1 ? 'near+far' : n, ...d });
    log(`cost ${n}-${k} ${JSON.stringify(d)}`);
  }
  results.costAfterTour = await page.evaluate(pageCost);
  log(`cost ${JSON.stringify(results.costAfterTour)}`);
  save();
}

// Two players on one screen: the same place seen by seat one and by seat two, and both at once in both orders.
if (PARTS.includes('pair') && SEATS > 1) {
  const other = { pos: [-30, 0, -55], look: [-60, 1.6, -55] };
  for (const k of houses(['o0', 'od', 'id'])) {
    for (const n of ['near', 'far', 'inS']) {
      const v = views(k)[n];
      for (const seat of [0, 1]) {
        await place(seat, v); await place(1 - seat, other);
        const loops = await settle();
        const meta = await grab(`same-${n}-${k}-seat${seat + 1}`, regsOf(k, v));
        results.shots.push({ part: 'pair-same', house: k, view: n, seat: seat + 1, loops, exposure: meta.exposure });
        log(`same ${n}-${k} seat ${seat + 1}`);
      }
    }
    // One near and one far, then swapped.
    for (const [x, y] of [['near', 'far'], ['far', 'near']]) {
      await place(0, views(k)[x]); await place(1, views(k)[y]);
      const loops = await settle();
      const meta = await grab(`both-${x}_${y}-${k}`, regsOf(k, views(k).near));
      results.shots.push({ part: 'pair-both', house: k, view: `${x}_${y}`, loops, exposure: meta.exposure });
      log(`both ${x}_${y}-${k}`);
    }
    save();
  }
}

// A fighter in front of the wall: three pictures of the same frame's pose (the page's animation time held): as it
// is, painted flat (its outline), and without it. Standing and crouched at the pier between window and door, standing
// on the crate (head and shoulders before the band), and standing at the north wall in the shade.
if (PARTS.includes('fighter') && info.fighter !== null) {
  const f = info.fighter;
  await page.evaluate((f) => { window.__fighter = f; }, f);
  const LOOKS = String(a.looks ?? info.look).split(',');
  const DIST = String(a.dist ?? '6,18,30').split(',').map(Number);
  const POSES = String(a.poses ?? 'stand,crouch,crate,shade').split(',');
  const putFighter = (pos, crouch, yaw) => page.evaluate(([f, pos, crouch, yaw]) => {
    const set = () => window.__sim.eval(((m, _me, x) => { const c = m.slots[x.f]; if (!c) return 0; c.queue.fire = x.crouch ? 256 : 0; c.queue.yaw = x.yaw; c.move = { ...c.move, pos: { x: x.pos[0], y: x.pos[1], z: x.pos[2] }, velY: 0, grounded: true }; c.health = 100; return 1; }).toString(), { f, pos, crouch, yaw });
    clearInterval(window.__fighterHold); window.__fighterHold = setInterval(() => void set(), 100);
    return set();
  }, [f, pos, crouch, yaw]);
  for (const look of LOOKS) {
    await sim((m, _me, [f, look]) => { const c = m.slots[f]; c.look = look; c.ownLook = look; return c.look; }, [f, look]);
    for (const k of houses(['o0', 'od', 'i0', 'id'])) {
      const g = geo(k);
      for (const pose of POSES) {
        // Stand 0.6 m off the wall; the crate (1 x 1.3 x 1 m) stands against the wall west of the window.
        const south = pose !== 'shade';
        const at = pose === 'crate' ? [g.xW + CRATE.u, CRATE.h, g.zS - 0.6] : south ? [g.xW + PIER.u, 0, g.zS - 0.6] : [g.xC, 0, g.zN + 0.6];
        await putFighter(at, pose === 'crouch', south ? Math.PI : 0);
        for (const d of pose === 'shade' ? DIST.filter((x) => x === 18) : DIST) {
          const eyeAt = south ? [at[0], 0, at[2] - d] : [at[0], 0, at[2] + d];
          await place(0, { pos: eyeAt, look: [at[0], pose === 'crate' ? 2.6 : 1.3, at[2]] });
          await sleep(1200);
          const loops = await settle();
          // Its body there and drawn?
          let seen = null;
          for (let i = 0; i < 40; i++) { seen = await page.evaluate(pageFighterPaint, [f, 'as-is']); if (seen.visible > 0) break; await sleep(500); }
          const name = `fighter-${look}-${k}-${pose}-${d}`;
          const regs = [{ id: 'body', pts: [[at[0] - 0.5, at[1], at[2]], [at[0] + 0.5, at[1], at[2]], [at[0] - 0.5, at[1] + 2, at[2]], [at[0] + 0.5, at[1] + 2, at[2]]] }, ...regions(k, south ? 'S' : 'N')];
          await grab(`${name}-a`, regs, true);
          await page.evaluate(pageFighterPaint, [f, 'flat']);
          await grab(`${name}-m`, regs, true);
          await page.evaluate(pageFighterPaint, [f, 'hide']);
          await grab(`${name}-b`, regs, true);
          await page.evaluate(pageFighterPaint, [f, 'as-is']);
          await page.evaluate(() => { const sc = window.__cs.view.scene; sc.useConstantAnimationDeltaTime = false; });
          results.fighterShots.push({ look, house: k, pose, dist: d, name, loops, seen });
          log(`${name} ${JSON.stringify(seen).slice(0, 200)}`);
        }
        save();
      }
    }
  }
}
results.costAtEnd = await page.evaluate(pageCost);
results.programsAfterWarmup = results.costAtEnd.programs - cost0.programs;
log(`programs built after the warm-up: ${results.programsAfterWarmup}; end ${JSON.stringify(results.costAtEnd)}`);
save();
await browser.close();
process.exit(0);
