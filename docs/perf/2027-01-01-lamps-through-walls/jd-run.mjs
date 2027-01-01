// PROTO AS-B5/B6 JADE-D (independent review, never merged): one page load of the review map maps/asb5_jaded.json
// (tools/proto/asb5-jaded-fixture.mjs on, then pnpm build) through the client's own renderer, and the pictures and
// counts of the parts asked for. One call is one load, so one turn on a shared machine. Software (SwiftShader):
// counts, bytes and pictures carry over to real machines, milliseconds do not.
//   node tools/proto/asb5-jaded-run.mjs --out <dir> --q low|medium|high [--seats 1|2] [--hour 12|7.5|23]
//        [--serve mix|0|c|d] [--parts core,extra,cost,strafe,fighter,pair,check] [--tours "near,far@o0,od;inE@od"] [--houses o0,od] [--looks a,b]
//        [--fhouses od] [--poses stand,crouch,crate,shade] [--dist 6,18,30]
//        [--steps 12] [--tag name] [--port 4347] [--size 1280x720]
// --serve: the built map chunk is served with the houses as built (mix: o0 oc od ob i0 ic id) or with every house in
// one version (0 plain, c cornice alone, d look D); --hour rewrites the map's hour (built as 12.25, day cycle off).
// Every picture is the canvas itself, read in the same task as its own frame draw (view.render()) (PNG, no HUD), with a .json
// beside it: cameras, exposure, and the screen boxes of the wall regions (tools/proto/asb5-jaded-analyse.py reads both).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const OUT = a.out, Q = a.q ?? 'high', SEATS = Number(a.seats ?? 1), HOUR = a.hour ?? '12', SERVE = a.serve ?? 'mix';
const PARTS = String(a.parts ?? 'core').split(',').flatMap((p) => (p === 'all' ? ['core', 'extra', 'cost', 'strafe', 'fighter', 'pair'] : [p])), PORT = Number(a.port ?? 4347);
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
const PIER = { u: 3.8, half: 0.3 };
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
      // (The band and the cornice are read over the window's and the door's bays: the arch reaches into the band's height.)
      out.push(q(id, [g.xW + (narrow ? PIER.u - PIER.half : 0.6), g.zS], [g.xW + (narrow ? PIER.u + PIER.half : 7.7), g.zS], y0, y1));
    } else if (wall === 'Si') {
      // The south wall's inner face (the band is repeated inside), seen from the room.
      const narrow = ['foot', 'tide', 'above', 'mid', 'under'].includes(id);
      out.push(q(id, [g.xW + (narrow ? PIER.u - PIER.half : 0.6), g.zS + GEO.thick], [g.xW + (narrow ? PIER.u + PIER.half : 7.7), g.zS + GEO.thick], y0, y1));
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
    inS: { pos: [g.xC, 0, g.zN - 1.5], look: [g.xC, 2.3, g.zS], walls: ['Si'] },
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
/**
 * Waits until every view's camera stands still (looked at every frame, two calm looks), then has every seat's eye
 * adapt to its own view at once (eyeAdaptation.ts settle, made for tests and pictures) and lets one frame pass, so the
 * picture is the third frame after the camera stopped. (Between frames the scene's exposure is the first seat's:
 * view.ts render ends with its eye's wear.) `slow`: the first way this script had, for the one check of the quick way
 * against it: every second frame plus 150 ms, three calm looks, the eyes' lifts and the exposure standing still too.
 */
async function pageSettle(slow) {
  const v = window.__cs.view, sc = v.scene;
  const seatCams = () => (v.seats?.length ? v.seats.map((s) => s.camera) : [sc.activeCamera]);
  const eyes = () => [v.eye, ...(v.seatEyes ?? [])].filter(Boolean);
  const cams = () => seatCams().map((c) => [c.globalPosition.x, c.globalPosition.y, c.globalPosition.z, ...c.getForwardRay(1).direction.asArray()]).flat();
  const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); });
  const still = async (read, want, most) => {
    let last = null, calm = 0, n = 0;
    for (; n < most && calm < want; n++) {
      await frames(slow ? 2 : 1); if (slow) await new Promise((r) => setTimeout(r, 150));
      const now = read();
      calm = last && now.length === last.length && now.every((x, j) => Math.abs(x - last[j]) < 0.004) ? calm + 1 : 0;
      last = now;
    }
    return n;
  };
  const a = await still(cams, slow ? 3 : 2, 60);
  const cs = seatCams();
  eyes().forEach((e, i) => { try { e.settle(cs[i] ?? cs[0]); } catch {} });
  const b = slow ? await still(() => [...cams(), ...eyes().map((e) => e.lift * 5), sc.imageProcessingConfiguration.exposure * 5], 3, 40) : await frames(1);
  return a + b;
}
/** Draws a frame and returns it as a PNG (base64), with the cameras and the screen boxes of the regions given. */
async function pageGrab([regions, zeroTime]) {
  const v = window.__cs.view, sc = v.scene, eng = sc.getEngine(), cv = eng.getRenderingCanvas();
  if (zeroTime) { sc.useConstantAnimationDeltaTime = true; sc.constantAnimationDeltaTime = 0; }
  // The game's own frame draw (view.ts render: seat masks, each seat's exposure, and the way back to the first seat).
  v.render();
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
      // (Project counts a view's rows from the viewport's own y, which Babylon counts from the bottom: moved to the picture's rows.)
      const dy = (h - vp.y - vp.height) - vp.y;
      return { id: r.id, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys) + dy, y1: Math.max(...ys) + dy, behind: pts.some((p) => p.z < 0 || p.z > 1) };
    });
    const p = cam.globalPosition, d = cam.getForwardRay(1).direction;
    return { name: cam.name, rect: [vp.x, h - vp.y - vp.height, vp.width, vp.height], pos: [p.x, p.y, p.z].map((x) => +x.toFixed(3)), dir: [d.x, d.y, d.z].map((x) => +x.toFixed(3)), fov: cam.fov, boxes };
  });
  const lifts = [v.eye, ...(v.seatEyes ?? [])].map((e) => (e ? e.lift : null));
  // exposure: the scene's after the frame (the first seat's); a view's own is that divided by the first lift, times its own.
  return { png, meta: { rows: 'picture', size: [cv.width, cv.height], exposure: sc.imageProcessingConfiguration.exposure, lifts, views: meta } };
}
/**
 * The fighter three times in one task, so no game frame comes between (the same pose, the animation's time held): as
 * it is (a), painted flat magenta (m: its outline to the pixel), and without it (b: the wall alone, its shadow gone too).
 */
async function pageFighter([slot, regions, grabSrc]) {
  const grab = new Function(`return (${grabSrc})`)();
  const v = window.__cs.view, sc = v.scene;
  const av = v.avatars?.get?.(slot);
  if (!av) return { error: 'no avatar' };
  const all = av.root.getChildMeshes(false).filter((m) => m !== av.placeholder && m.getTotalVertices?.() > 0);
  // Marks over its head (a team disc, a rank, an aura) are not its body: off.
  const marks = new Set([av.tag?.node, av.rankHalo, av.aura, av.crown].filter(Boolean).flatMap((n) => [n, ...(n.getChildMeshes?.(false) ?? [])]));
  for (const n of marks) n.setEnabled?.(false);
  const meshes = all.filter((m) => !marks.has(m) && m.isVisible && m.isEnabled());
  const seen = { meshes: all.length, drawn: meshes.length, names: meshes.slice(0, 10).map((m) => `${m.name}${m.skeleton ? '*' : ''}:${m.material?.getClassName?.()}`), tag: !!av.tag, placeholder: !!(av.placeholder?.isVisible && av.placeholder.isEnabled()) };
  if (!meshes.length) return { seen };
  if (!window.__flat) {
    const Std = sc.materials.find((m) => m.getClassName?.() === 'StandardMaterial')?.constructor;
    if (!Std) return { seen, error: `no StandardMaterial in the scene: ${[...new Set(sc.materials.map((m) => m.getClassName?.()))]}` };
    const f = new Std('asb5-jaded-flat', sc);
    f.disableLighting = true;
    f.emissiveColor.set(1, 0, 1); f.diffuseColor.set(0, 0, 0); f.specularColor.set(0, 0, 0);
    f.fogEnabled = false;
    window.__flat = f;
  }
  for (const m of meshes) await window.__flat.forceCompilationAsync(m, { useInstances: !!(m.hasInstances || m.hasThinInstances) }).catch(() => {});
  // From here on nothing is awaited.
  const saved = meshes.map((m) => [m, m.material, m.isVisible]);
  const out = {};
  try {
    out.a = await grab([regions, true]);
    for (const m of meshes) m.material = window.__flat;
    out.m = await grab([null, true]);
    window.__fighterShow = false;
    out.b = await grab([null, true]);
  } finally {
    for (const [m, mat] of saved) m.material = mat;
    window.__fighterShow = true;
    sc.useConstantAnimationDeltaTime = false;
  }
  return { seen, ...out };
}
/** Every mesh of the scene: its name, material, vertices, triangles and where it is (to tell the houses' own meshes apart). */
async function pageMeshes() {
  const sc = window.__cs.view.scene;
  return sc.meshes.filter((m) => m.getTotalVertices?.() > 0).map((m) => {
    const b = m.getBoundingInfo().boundingBox;
    const r1 = (x) => Math.round(x * 10) / 10;
    return { name: m.name, material: m.material?.name ?? null, cls: m.material?.getClassName?.() ?? null, vertices: m.getTotalVertices(), triangles: Math.round((m.getTotalIndices?.() ?? 0) / 3), min: [b.minimumWorld.x, b.minimumWorld.y, b.minimumWorld.z].map(r1), max: [b.maximumWorld.x, b.maximumWorld.y, b.maximumWorld.z].map(r1), on: m.isEnabled() && m.isVisible, source: m.sourceMesh?.name ?? null, thin: m.thinInstanceCount || 0 };
  });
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
  let frame = 0, last = 0; const per = [], tris = [], gaps = [];
  const wrap = (name) => {
    const o = eng[name];
    if (!o) return null;
    eng[name] = function (...x) { if (frame > 0) per[frame - 1] = (per[frame - 1] ?? 0) + 1; return o.apply(this, x); };
    return () => { eng[name] = o; };
  };
  // (engine.draw and drawUnIndexed call these two inside: only the two low ones are counted, so no draw counts twice.)
  const un = ['drawElementsType', 'drawArraysType'].map(wrap).filter(Boolean);
  const obs = sc.onAfterRenderObservable.add(() => { if (frame > 0) tris[frame - 1] = (tris[frame - 1] ?? 0) + sc.getActiveIndices() / 3; });
  // (softwareFrameMs: the time from one frame to the next with the frame cap off. Software rendering: a comparison
  // between versions on this machine only, never a frame rate.)
  await new Promise((r) => { const f = (t) => { if (frame > 0) gaps.push(t - last); last = t; frame++; if (frame > n) r(1); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  un.forEach((u) => u());
  sc.onAfterRenderObservable.remove(obs);
  const med = (x) => [...x].sort((p, q) => p - q)[Math.floor(x.length / 2)];
  return { draws: med(per), triangles: Math.round(med(tris)), activeMeshes: sc.getActiveMeshes().length, softwareFrameMs: Math.round(med(gaps) * 10) / 10 };
}

// ---- The load ----
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H } });
await ctx.addInitScript((g) => { try { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp'); localStorage.setItem('tiletrigger.setup', '1'); } catch {} }, Q);
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log(`  page error: ${e.message}`); });
await page.goto(`http://127.0.0.1:${PORT}/?test=1&seed=1&god=1&offline=asb5_jaded&gamemode=core.tdm&bots=3${SEATS > 1 ? `&seats=${SEATS}` : '&seats=1'}`);
await page.waitForFunction((n) => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && (n < 2 || window.__couch?.seats?.[0]?.seat?.local?.alive), SEATS, { timeout: 900000, polling: 500 });
log('playing');
const sim = (fn, arg) => page.evaluate(([s, x]) => window.__sim.eval(s, x), [fn.toString(), arg]);
const keep = await page.evaluate(() => [window.__cs.slot, ...(window.__couch?.seats ?? []).map((s) => s.seat.slot)]);
// (A bot may not have come in yet.)
for (let i = 0; i < 20; i++) { if (await sim((m, _me, keep) => m.slots.some((c) => c && !keep.includes(c.slot) && (c.bot || c.kind === 'bot') && c.alive), keep)) break; await sleep(1000); }
// One bot stays as the fighter, held (it takes no step and fires nothing of its own); the others leave.
const info = await sim((m, _me, keep) => {
  let fighter = null;
  for (const c of m.slots) {
    if (!c) continue;
    if (keep.includes(c.slot)) { c.invulnerable = true; continue; }
    if (fighter === null && (c.bot || c.kind === 'bot') && c.alive) {
      fighter = c.slot; c.invulnerable = true;
      c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: c.queue.fire ?? 0, yaw: c.queue.yaw ?? Math.PI, pitch: 0 })));
      c.queue.held = true;
      c.move = { ...c.move, pos: { x: -30, y: 0, z: 30 }, velY: 0, grounded: true };
    } else if (c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
  }
  const f = fighter === null ? null : m.slots[fighter];
  return { fighter, look: f?.look, faction: f?.faction, mine: m.slots[keep[0]]?.faction, size: f?.size, roster: m.slots.filter(Boolean).map((c) => `${c.slot}:${c.kind}:${c.bot ? 'bot' : ''}:${c.alive ? 'alive' : 'dead'}`) };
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
    const av = window.__fighter != null ? v.avatars?.get?.(window.__fighter) : null;
    const own = av ? new Set(av.root.getChildMeshes(false)) : new Set();
    for (const m of v.scene.meshes) if (m.skeleton && m.isVisible && !own.has(m)) m.isVisible = false;
    // The fighter (its body, every level of detail, and what it holds) shows only while window.__fighterShow is set.
    for (const m of own) if (m !== av.placeholder) m.isVisible = !!window.__fighterShow;
    for (const cam of v.scene.cameras) for (const m of cam.getChildMeshes(false)) if (m.isVisible) m.isVisible = false;
  });
}, Q);
if (info.fighter !== null) await page.evaluate((f) => { window.__fighter = f; }, info.fighter);
const cost0 = await page.evaluate(pageCost);
const programKeys0 = await page.evaluate(() => Object.keys(window.__cs.view.scene.getEngine()._compiledEffects ?? {}));
if (PARTS.includes('cost')) writeFileSync(`${OUT}/${TAG}-meshes.json`, JSON.stringify(await page.evaluate(pageMeshes)));
const results = { tag: TAG, quality: Q, seats: SEATS, hour: HOUR, serve: SERVE, size: [W, H], warm, fighter: info, costAfterWarmup: cost0, shots: [], views: [], strafe: [], fighterShots: [] };
const FILE = `${OUT}/${TAG}.json`;
const save = () => writeFileSync(FILE, JSON.stringify({ ...results, errs }, null, 1));
const place = async (i, v, min) => { const s = { pos: v.pos, ...aim(v) }; await page.evaluate(pagePlace, [i, s]); };
const settle = (slow = false) => page.evaluate(pageSettle, slow);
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

async function tour(part, names, hs, slow = false) {
  for (const k of hs) for (const n of names) {
    const v = views(k)[n];
    await place(0, v);
    const loops = await settle(slow);
    const meta = await grab(`${slow ? 'slow-' : ''}${n}-${k}`, regsOf(k, v));
    results.shots.push({ part, house: k, view: n, loops, exposure: meta.exposure, lifts: meta.lifts });
    log(`${slow ? 'slow-' : ''}${n}-${k} exposure ${meta.exposure.toFixed(3)} after ${loops} looks`);
  }
  save();
}
if (SEATS > 1) await place(1, { pos: [-30, 0, -55], look: [-60, 1.6, -55] });
const SIX = ['o0', 'oc', 'od', 'i0', 'ic', 'id'];
// The quick settling against the slow way, on one view (the same exposure to 0.01 and the same picture?).
if (PARTS.includes('check')) { await tour('check', ['near'], ['od'], true); await tour('check', ['near'], ['od']); await tour('check', ['inS'], ['od'], true); await tour('check', ['inS'], ['od']); }
// core: plain, cornice alone and D on both plasters at 6 m, at 18 m and indoors (the south wall from inside: its foot,
// the band and the ceiling's edge). extra: the corner, the north and the east wall of the D houses, the 30 m view, and
// band and damp without the cornice. --tours "near,far@o0,od;inE@od": any views at any houses.
const TOURS = [
  ...(PARTS.includes('core') ? [[['near', 'far', 'inS'], SIX]] : []),
  ...(PARTS.includes('extra') ? [[['corner', 'north', 'east'], ['od', 'id']], [['range'], ['o0', 'od']], [['near', 'far'], ['ob']]] : []),
  ...(a.tours ? String(a.tours).split(';').map((t) => t.split('@').map((x) => x.split(','))) : []),
];
for (const [names, hs] of TOURS) await tour('tour', names, ONLY ? hs.filter((h) => ONLY.includes(h)) : hs);
// --twice: the --tours views once more in the same page, some seconds later (files slow-<view>-<house>): what sits on
// the wall is in both, what drifts through the air is not.
if (a.twice && a.tours) { await sleep(4000); for (const [names, hs] of TOURS.slice(-String(a.tours).split(';').length)) await tour('tour', names, hs, true); }

// The camera moved slowly sideways: 12 steps of 4 cm at 6 m and at 18 m (the band and the foot, step by step).
const STEPS = Number(a.steps ?? 12);
if (PARTS.includes('strafe')) {
  for (const k of houses(['o0', 'od'])) for (const n of ['near', 'far']) {
    const v = views(k)[n];
    for (let s = 0; s < STEPS; s++) {
      await place(0, { ...v, pos: [v.pos[0] + s * 0.04, v.pos[1], v.pos[2]], look: [v.look[0] + s * 0.04, v.look[1], v.look[2]] });
      await settle();
      await grab(`strafe-${n}-${k}-${String(s).padStart(2, '0')}`, regsOf(k, v));
    }
    results.strafe.push({ house: k, view: n, steps: STEPS, step: 0.04 });
    log(`strafe ${n}-${k}`);
    save();
  }
}

// Draws and triangles per frame at each house's stops, and the whole scene's totals.
if (PARTS.includes('cost')) {
  for (const k of houses(SERVE === 'mix' ? SIX : ['od', 'id'])) for (const n of SEATS > 1 ? ['near'] : ['near', 'far', 'inS']) {
    const v = views(k)[n];
    await place(0, v);
    if (SEATS > 1) await place(1, views(k).far);
    await settle();
    const d = await page.evaluate(pageDraws, 12);
    results.views.push({ house: k, view: SEATS > 1 ? 'near+far' : n, ...d });
    log(`cost ${n}-${k} ${JSON.stringify(d)}`);
  }
  results.costAfterTour = await page.evaluate(pageCost);
  log(`cost ${JSON.stringify(results.costAfterTour)}`);
  save();
}

// Two players on one screen. Per house four pictures of two views each: one at 6 m and one at 18 m, then swapped;
// one indoors and one out in the open, then swapped. So every place is seen once by each seat, and both seat orders
// are there. The plain ochre house comes first: the control (do the two seats agree on a wall without any trim?).
if (PARTS.includes('pair') && SEATS > 1) {
  const open = { pos: [-30, 0, -55], look: [-60, 1.6, -55] };
  for (const k of houses(SIX)) {
    const V = views(k);
    for (const [name, x, y] of [['near_far', V.near, V.far], ['far_near', V.far, V.near], ['inS_open', V.inS, open], ['open_inS', open, V.inS]]) {
      await place(0, x); await place(1, y);
      const loops = await settle();
      const meta = await grab(`pair-${name}-${k}`, [...regions(k, 'S'), ...regions(k, 'Si')]);
      results.shots.push({ part: 'pair', house: k, view: name, loops, exposure: meta.exposure, lifts: meta.lifts });
      log(`pair ${name}-${k} exposure ${meta.exposure.toFixed(3)} lifts ${meta.lifts.map((l) => l?.toFixed(3))}`);
    }
    save();
  }
}

// (debug: what the fighter's avatar is made of.)
if (PARTS.includes('debug') && info.fighter !== null) {
  const at = [geo('od').xE + 0.6, 0, geo('od').zC];
  await sim((m, _me, [f, p]) => { const c = m.slots[f]; c.move = { ...c.move, pos: { x: p[0], y: p[1], z: p[2] }, velY: 0, grounded: true }; return 1; }, [info.fighter, at]);
  await place(0, { pos: [at[0] + 6, 0, at[2]], look: [at[0], 1.3, at[2]] });
  await sleep(3000); await settle();
  console.log(JSON.stringify(await page.evaluate(([f, at]) => {
    const v = window.__cs.view, av = v.avatars.get(f);
    const chain = (m) => { const o = []; for (let n = m; n; n = n.parent) o.push(n.name); return o.join(' < '); };
    return { avatars: [...v.avatars.keys()], keys: av && Object.keys(av), anim: av?.anim?.constructor?.name, animKeys: av?.anim && Object.keys(av.anim).slice(0, 60), chKeys: av?.anim?.ch && Object.keys(av.anim.ch),
      near: v.scene.meshes.filter((m) => m.getTotalVertices?.() > 0 && Math.hypot(m.getAbsolutePosition().x - at[0], m.getAbsolutePosition().z - at[2]) < 2.5).map((m) => `${chain(m)} | skel ${!!m.skeleton} vis ${m.isVisible} en ${m.isEnabled()} inst ${m.isAnInstance}`) };
  }, [info.fighter, at]), null, 1));
}

// A fighter in front of the wall: three pictures of the same frame's pose (the page's animation time held): as it
// is, painted flat (its outline), and without it. Standing and crouched at the pier between window and door, standing
// on the crate (head and shoulders before the band), and standing at the north wall in the shade.
if (PARTS.includes('fighter') && info.fighter !== null) {
  const f = info.fighter;
  await page.evaluate(() => { window.__fighterShow = true; });
  const LOOKS = String(a.looks ?? info.look).split(',');
  const DIST = String(a.dist ?? '6,18').split(',').map(Number);
  const POSES = String(a.poses ?? 'stand,crouch,crate,shade').split(',');
  const putFighter = (pos, crouch, yaw) => page.evaluate(([f, pos, crouch, yaw]) => {
    const set = () => window.__sim.eval(((m, _me, x) => { const c = m.slots[x.f]; if (!c) return 0; c.queue.fire = x.crouch ? 256 : 0; c.queue.yaw = x.yaw; c.move = { ...c.move, pos: { x: x.pos[0], y: x.pos[1], z: x.pos[2] }, velY: 0, grounded: true }; c.health = 100; return 1; }).toString(), { f, pos, crouch, yaw });
    clearInterval(window.__fighterHold); window.__fighterHold = setInterval(() => void set(), 100);
    return set();
  }, [f, pos, crouch, yaw]);
  let lastNames = null;
  for (const look of LOOKS) {
    // A look id is a character's `look` (content/characters/*.json: core.<name>). The match's own swap (Roulette's
    // "swap on kill": Match.swapLook) changes the body at once and tells every screen.
    const was = await sim((m, _me, [f, look]) => { const c = m.slots[f]; const was = c.look; if (was !== look) { if (m.swapLook) m.swapLook(c, look); else { c.look = look; m.applyBodySize?.(c); } c.ownLook = look; } return was; }, [f, look]);
    let fresh = was !== look ? JSON.stringify(lastNames) : null;
    for (const k of (a.fhouses ? String(a.fhouses).split(',') : houses(['o0', 'od']))) {
      const g = geo(k);
      for (const pose of POSES) {
        // Standing and crouched 0.6 m off the middle of the east wall (a whole wall: no door near that would open for
        // it), on the crate against the south wall (1 x 1.3 x 1 m, by the west corner), in the shade at the north wall.
        const wall = pose === 'crate' ? 'S' : pose === 'shade' ? 'N' : 'E';
        const at = wall === 'S' ? [g.xW + CRATE.u, CRATE.h, g.zS - 0.6] : wall === 'E' ? [g.xE + 0.6, 0, g.zC] : [g.xC, 0, g.zN + 0.6];
        const out = wall === 'S' ? [0, -1] : wall === 'E' ? [1, 0] : [0, 1];
        await putFighter(at, pose === 'crouch', Math.atan2(out[0], out[1]));
        for (const d of DIST) {
          const eyeAt = [at[0] + out[0] * d, 0, at[2] + out[1] * d];
          await place(0, { pos: eyeAt, look: [at[0], pose === 'crate' ? 2.6 : 1.3, at[2]] });
          if (SEATS > 1) await place(1, { pos: eyeAt, look: [at[0], pose === 'crate' ? 2.6 : 1.3, at[2]] });
          await sleep(pose === 'crouch' ? 1200 : 600);
          const loops = await settle();
          const name = `fighter-${look}-${k}-${pose}-${d}`;
          const side = [out[1] * 0.5, out[0] * 0.5];
          const regs = [{ id: 'body', pts: [[at[0] - side[0], at[1], at[2] - side[1]], [at[0] + side[0], at[1], at[2] + side[1]], [at[0] - side[0], at[1] + 2.2, at[2] - side[1]], [at[0] + side[0], at[1] + 2.2, at[2] + side[1]]] }, ...regions(k, wall)];
          // Its body there and drawn (a new look's model may still be loading)?
          let r = null;
          // (After a change of look: wait until the body drawn is another model than before.)
          for (let i = 0; i < 40; i++) { r = await page.evaluate(pageFighter, [f, regs, pageGrab.toString()]); if (r.a && !r.seen.placeholder && !(fresh && JSON.stringify(r.seen.names) === fresh && i < 24)) break; await sleep(500); }
          fresh = null; lastNames = r.seen?.names ?? lastNames;
          const seen = r.seen ?? r;
          if (r.a) for (const x of ['a', 'm', 'b']) { writeFileSync(`${OUT}/${TAG}-${name}-${x}.png`, Buffer.from(r[x].png, 'base64')); if (x === 'a') writeFileSync(`${OUT}/${TAG}-${name}-a.json`, JSON.stringify(r.a.meta)); }
          results.fighterShots.push({ look, house: k, pose, wall, dist: d, name, loops, seen });
          log(`${name} ${JSON.stringify(seen).slice(0, 200)}`);
        }
        save();
      }
    }
  }
}
results.costAtEnd = await page.evaluate(pageCost);
results.programsAfterWarmup = results.costAtEnd.programs - cost0.programs;
results.newPrograms = await page.evaluate((before) => {
  const eff = window.__cs.view.scene.getEngine()._compiledEffects ?? {};
  const had = new Set(before);
  return Object.keys(eff).filter((k) => !had.has(k)).map((k) => { const e = eff[k]; const n = e?.name; return { name: typeof n === 'string' ? n : JSON.stringify(n), defines: String(e?.defines ?? '').replace(/\s+/g, ' ').slice(0, 1500), meshes: window.__cs.view.scene.meshes.filter((m) => (m.subMeshes ?? []).some((sm) => sm.effect === e || sm._drawWrapper?.effect === e)).slice(0, 12).map((m) => `${m.name}:${m.material?.name}`) };
  });
}, programKeys0);
if (results.newPrograms.length) log(`new programs: ${JSON.stringify(results.newPrograms).slice(0, 3000)}`);
log(`programs built after the warm-up: ${results.programsAfterWarmup}; end ${JSON.stringify(results.costAtEnd)}`);
save();
await browser.close();
process.exit(0);
