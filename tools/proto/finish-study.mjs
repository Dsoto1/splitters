// PROTO (proto/art02-early-b, never merged): a study of wall finishes (lane A's ART materials), ready for new ones the
// day they are pushed. ART03 readiness (lane B's lead, 2026-12-21: damp and salt bands at 0.6 m). Lane B makes no
// materials of its own: the finishes are named on the command line, by their catalog ids.
//
//   node tools/proto/finish-study.mjs map   --tag art03 --finishes core.damp_band,core.salt_band [--band 0.6] [--y 0]
//   node tools/proto/finish-study.mjs shots --tag art03 --finishes … [same --band/--y] --out <dir> [--only low,medium,high]
//
// `map` writes maps/<tag>_study.json and maps/<tag>_ctrl.json (testOnly, never merged): five 6 m plaster walls 4.5 m
// high along z = 10, facing −z, each with a band `--band` m tall proud of its face at height `--y` (0: the wall's foot):
//   P   plaster band (the reference: what the wall reads like without a finish)
//   F1… each finish on the band grid (up to 3)
//   F1' the first finish 0.2 m off the grid (does its pattern follow the band or the wall?), when there is room
//   W   whole-wall 3 × 3 m panels, the first two finishes side by side (the laid-wrong case)
// The control map is the same with every band plaster. Materials are per part here (the study's only way to place
// them); in a real map they belong on a style's trim or accent role (AS-B5).
//
// `shots` needs a built client (packages/client/dist; serves it on 127.0.0.1:4333 with vite preview) and writes, per
// map and quality (1280×720, solo, software rendering unless CHROMIUM points at a GPU browser):
//   - a JPEG per bay at 6 m, and of all bays at 15 m and 20 m; per band its screen box's greyscale mean, sd, edge
//     energy and row range (readout.json);
//   - a strafe at 18 m (31 frames, 4 cm apart): per band how much its mean and sd pulse, and a strip JPEG;
//   - draws per frame on a held 20 m view, by pass (shadow map, prepass, main) and by material, with the finishes' own
//     draws and the scenery's apart (border scenery is seeded by the map's id, so the two maps' trees differ: compare
//     the finishes' and the non-scenery draws, not the totals);
//   - texture memory (count, MiB with mips, array layers);
//   - at Low and for each finish (the Low check): the texture the band samples (picked at the band from 6 m: its
//     material's active textures and sizes), how many texels span the band's height (the picked UV at the band's top
//     and bottom × the texture's height), and at 20 m the band's contrast against the plaster band. Lane B's bar
//     (lead, 2026-12-21): a band survives Low when ≥ 16 texels span it and its 20 m sd is ≥ 2× the plaster band's.
//     An engineering readability floor, not an art judgement: GPT and lane A judge the look.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k, d = null) => { const i = args.indexOf(`--${k}`); return i > 0 ? args[i + 1] : d; };
const TAG = opt('tag', 'study');
const FINISHES = (opt('finishes') ?? '').split(',').filter(Boolean);
const BAND = Number(opt('band', '0.6'));
const Y = Number(opt('y', '0'));
if (!['map', 'shots'].includes(cmd) || !FINISHES.length) {
  console.log('usage: finish-study.mjs map|shots --tag <tag> --finishes <id,id…> [--band 0.6] [--y 0] [--out dir] [--only low,medium,high]');
  process.exit(2);
}
const MAPS = [`${TAG}_study`, `${TAG}_ctrl`];
const WZ = 10, FACE = WZ - 0.3;

/** The bays: [{ id, x, y, h, w, finish, panel? }], the same for map and shots. */
function layout() {
  const xs = [-14, -7, 0, 7, 14];
  const bays = [{ id: 'P plaster', x: xs[0], y: Y, h: BAND, w: 6, finish: 'core.plaster' }];
  const fs = FINISHES.slice(0, 3);
  fs.forEach((f, i) => bays.push({ id: `F${i + 1} ${f.replace(/^core\./, '')}`, x: xs[1 + i], y: Y, h: BAND, w: 6, finish: f }));
  if (bays.length < 4) bays.push({ id: `F1' ${fs[0].replace(/^core\./, '')} +0.2`, x: xs[bays.length], y: Y + 0.2, h: BAND, w: 6, finish: fs[0] });
  const px = xs[4];
  bays.push({ id: `W1 ${fs[0].replace(/^core\./, '')} wall`, x: px - 1.5, y: 0.5, h: 3, w: 3, finish: fs[0], panel: true });
  bays.push({ id: `W2 ${(fs[1] ?? fs[0]).replace(/^core\./, '')} wall`, x: px + 1.5, y: 0.5, h: 3, w: 3, finish: fs[1] ?? fs[0], panel: true });
  return bays;
}

if (cmd === 'map') {
  const COLS = 61, ROWS = 61;
  for (const [id, ctrl] of [[MAPS[0], false], [MAPS[1], true]]) {
    let n = 0;
    const nid = (k) => `${k}_${String(++n).padStart(3, '0')}`;
    const entities = [];
    const block = (x, y, z, size, material) => entities.push({ id: nid('block'), position: [x, y, z], kind: 'block', size, yaw: 0, material, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
    for (const x of [-14, -7, 0, 7, 14]) block(x, 0, WZ, [6, 4.5, 0.6], 'core.plaster');
    for (const b of layout()) block(b.x, b.y, FACE - 0.05, [b.w, b.h, 0.1], ctrl ? 'core.plaster' : b.finish);
    entities.push({ id: 'spawn_a', position: [0, 0, -20], kind: 'spawn', yaw: 0, faction: null });
    entities.push({ id: 'spawn_b', position: [20, 0, -25], kind: 'spawn', yaw: 0, faction: null });
    const now = '2026-12-21T00:00:00.000Z';
    const doc = {
      format: 'tiletrigger.map', formatVersion: 50,
      metadata: { id, name: `${TAG} finish study${ctrl ? ' (control)' : ''} (proto)`, author: '', description: `Throwaway study map (proto only): ${FINISHES.join(', ')}, ${BAND} m bands at ${Y} m.`, createdAt: now, updatedAt: now, parentId: null, recommendedPlayers: { min: 1, max: 4 }, supportedModes: ['core.tdm'], testOnly: true },
      classicStructure: { cellSize: 8, levelHeight: 4, theme: 'core.prototype', tiles: [] },
      entities, factions: [], logic: { variables: [], timers: [], objectives: [], rules: [] },
      terrain: { origin: [-30, -30], spacing: 1, cols: COLS, rows: ROWS, baseY: -1, heights: new Array(COLS * ROWS).fill(100), materials: new Array((COLS - 1) * (ROWS - 1)).fill(1), groundTheme: 'ground.desert', grounds: ['core.rippled_sand'], boundary: true, foliage: [] },
      bounds: null, backdrop: { sky: 'clear', scenery: 'none', ground: 'sand', haze: 0.2 }, physics: null, blood: null, teamSetup: null, dependencies: [],
    };
    writeFileSync(new URL(`../../maps/${id}.json`, import.meta.url), JSON.stringify(doc) + '\n');
    console.log(`wrote maps/${id}.json`, entities.length, 'entities');
  }
  console.log('bays:', layout().map((b) => b.id).join(' | '));
  console.log('next: pnpm content:rebuild if the finishes are new to this checkout, pnpm build, then the shots');
  process.exit(0);
}

// ---------------------------------------------------------------- shots
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = opt('out');
if (!OUT) throw new Error('--out <dir> is needed');
const QUALITIES = opt('only', 'low,medium,high').split(',');
mkdirSync(OUT, { recursive: true });
const ROOT = new URL('../../', import.meta.url).pathname;
const PORT = Number(process.env.STUDY_PORT ?? 4333);
const web = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-web.pid, 'SIGTERM'); } catch {} });
await sleep(5000);

const BAYS = layout();
const BANDS = BAYS.map((b) => ({ ...b, face: FACE - 0.1 }));
const STRIPED = BANDS.filter((b) => !b.panel);
const midY = Y + BAND / 2;
const look = (pos, at) => ({ pos, yaw: Math.atan2(at[0] - pos[0], at[2] - pos[2]), pitch: Math.atan2(at[1] - (pos[1] + 1.6), Math.hypot(at[0] - pos[0], at[2] - pos[2])) });
const STOPS = [
  ...BAYS.filter((b) => !b.panel).slice(1).map((b) => ({ name: `${b.id.split(' ')[0]}-6m`, ...look([b.x, 0, FACE - 6], [b.x, b.y + b.h / 2, FACE]) })),
  { name: 'W-6m', ...look([14, 0, FACE - 6], [14, 2.0, FACE]) },
  { name: 'all-15m', ...look([0, 0, FACE - 15], [0, Math.max(1.2, midY), FACE]) },
  { name: 'all-20m', ...look([0, 0, FACE - 20], [0, Math.max(1.2, midY), FACE]) },
];

async function pagePlace([s, hold]) {
  const slot = window.__cs.slot;
  const set = () => window.__sim.eval(((m, _me, a) => { const c = m.slots[a.slot]; if (c) { c.move = { ...c.move, pos: { x: a.p[0], y: a.p[1], z: a.p[2] }, velY: 0, grounded: true }; c.health = 100; } return 1; }).toString(), { slot, p: s.pos });
  await set();
  window.__cs.input.yaw = s.yaw;
  window.__cs.input.pitch = s.pitch;
  if (window.__hold) clearInterval(window.__hold);
  window.__hold = hold ? setInterval(() => void set(), 100) : null;
  return 1;
}
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); });

/** Screen boxes of the bands (CSS px), from the active camera; also the band's top and bottom middles, for picking. */
async function pageBoxes(bands) {
  const v = window.__cs.view;
  const cam = v.scene.activeCamera ?? v.seats[0].camera;
  const V = cam.position.constructor;
  const M = cam.getWorldMatrix().constructor;
  const eng = v.scene.getEngine();
  const w = eng.getRenderWidth(), h = eng.getRenderHeight();
  const vp = cam.viewport.toGlobal(w, h);
  const sx = innerWidth / w, sy = innerHeight / h;
  const tm = v.scene.getTransformMatrix();
  const P = (x, y, z) => V.Project(new V(x, y, z), M.Identity(), tm, vp);
  return bands.map((b) => {
    const z = b.face;
    const inset = Math.min(0.25, b.w / 8), lip = Math.min(0.04, b.h / 8);
    const pts = [[b.x - b.w / 2 + inset, b.y + lip], [b.x + b.w / 2 - inset, b.y + lip], [b.x - b.w / 2 + inset, b.y + b.h - lip], [b.x + b.w / 2 - inset, b.y + b.h - lip]].map(([x, y]) => P(x, y, z));
    const xs = pts.map((p) => p.x * sx), ys = pts.map((p) => p.y * sy);
    const behind = pts.some((p) => p.z < 0 || p.z > 1);
    const top = P(b.x, b.y + b.h - 0.02, z), bot = P(b.x, b.y + 0.02, z);
    return { id: b.id, x0: Math.max(0, Math.min(...xs)), x1: Math.min(innerWidth, Math.max(...xs)), y0: Math.max(0, Math.min(...ys)), y1: Math.min(innerHeight, Math.max(...ys)), behind, top: [top.x, top.y], bot: [bot.x, bot.y] };
  });
}

/** Region statistics on a screenshot (in a page of its own). */
async function pageStats([b64, boxes]) {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return boxes.map((b) => {
    const x0 = Math.round(b.x0), y0 = Math.round(b.y0), w = Math.round(b.x1 - b.x0), h = Math.round(b.y1 - b.y0);
    if (b.behind || w < 4 || h < 2) return { id: b.id, px: [w, h], off: true };
    const d = g.getImageData(x0, y0, w, h).data;
    const L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = (0.2126 * d[4 * i] + 0.7152 * d[4 * i + 1] + 0.0722 * d[4 * i + 2]) / 255;
    let s = 0, s2 = 0, ex = 0, ey = 0;
    for (let i = 0; i < L.length; i++) { s += L[i]; s2 += L[i] * L[i]; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) ex += Math.abs(L[y * w + x + 1] - L[y * w + x]);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) ey += Math.abs(L[(y + 1) * w + x] - L[y * w + x]);
    const mean = s / L.length;
    const rows = [];
    for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) r += L[y * w + x]; rows.push(r / w); }
    const r3 = (v) => Math.round(v * 1000) / 1000;
    return { id: b.id, px: [w, h], mean: r3(mean), sd: r3(Math.sqrt(Math.max(0, s2 / L.length - mean * mean))), edgeX: r3(ex / Math.max(1, h * (w - 1))), edgeY: r3(ey / Math.max(1, (h - 1) * w)), rowRange: r3(Math.max(...rows) - Math.min(...rows)) };
  });
}

async function pageMemory() {
  const sc = window.__cs.view.scene;
  let bytes = 0, layers = 0, n = 0;
  for (const t of sc.textures) {
    const s = t.getSize?.() ?? { width: 0, height: 0 };
    const it = t._texture ?? t.getInternalTexture?.();
    const depth = it?.depth || it?.baseDepth || 1;
    bytes += s.width * s.height * 4 * depth * (it?.generateMipMaps === false ? 1 : 4 / 3);
    n++;
    if (depth > 1) layers += depth;
  }
  return { textures: n, mib: Math.round((bytes / 1048576) * 100) / 100, arrayLayers: layers, materials: sc.materials.length, active: sc.getActiveMeshes().length };
}

/** Draws per frame over `n` frames, by pass and by material·mesh (the shadow map's included). */
async function pageDraws([n, finishes, bandMeshes]) {
  const sc = window.__cs.view.scene, eng = sc.getEngine();
  const counts = new Map(); let cur = null, frame = 0; const per = [];
  const Mesh = sc.meshes.find((m) => m.getClassName?.() === 'Mesh').constructor;
  const origRender = Mesh.prototype.render;
  Mesh.prototype.render = function (...a) { const o = cur; cur = this; try { return origRender.apply(this, a); } finally { cur = o; } };
  const SG = sc.lights.map((l) => l.getShadowGenerator?.()).find(Boolean);
  const SGP = SG ? Object.getPrototypeOf(SG) : null;
  const origSh = SGP?._renderSubMeshForShadowMap;
  if (SGP) SGP._renderSubMeshForShadowMap = function (sm, ...a) { const o = cur; cur = sm.getRenderingMesh?.() ?? sm.getMesh(); try { return origSh.call(this, sm, ...a); } finally { cur = o; } };
  const wrap = (name) => {
    const o = eng[name];
    if (!o) return null;
    eng[name] = function (...a) {
      if (frame > 0) {
        const t = eng._currentRenderTarget;
        const pass = t ? (t.label || t.texture?.label || t.name || 'rtt') : 'main';
        const k = `${pass} | ${cur ? `${cur.material?.name ?? '-'} · ${cur.name.replace(/_\d+$/, '')}` : '(post)'}`;
        counts.set(k, (counts.get(k) ?? 0) + 1);
        per[frame - 1] = (per[frame - 1] ?? 0) + 1;
      }
      return o.apply(this, a);
    };
    return () => { eng[name] = o; };
  };
  const un = ['drawElementsType', 'drawArraysType', 'drawUnIndexed', 'draw'].map(wrap).filter(Boolean);
  await new Promise((r) => { const f = () => { frame++; if (frame > n) r(1); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  un.forEach((u) => u());
  Mesh.prototype.render = origRender;
  if (SGP) SGP._renderSubMeshForShadowMap = origSh;
  const byPass = {}, finish = Object.fromEntries(finishes.map((f) => [f, 0]));
  // The meshes the bands were picked on (a map's blocks are merged into chunk meshes by material family: a finish that
  // is a layer of the level's texture array draws inside them, with no draw of its own).
  const inMeshes = Object.fromEntries(Object.entries(bandMeshes).map(([f, ms]) => [f, { meshes: ms, draws: 0 }]));
  let scenery = 0;
  for (const [k, c] of counts) {
    const [pass, what] = k.split(' | ');
    byPass[pass] = (byPass[pass] ?? 0) + c / n;
    if (/(^|· )(env_|backdrop|border)/.test(what) || /^env_|colormap/.test(what)) scenery += c / n;
    for (const f of finishes) if (what.includes(f)) finish[f] += c / n;
    for (const v of Object.values(inMeshes)) if (v.meshes.some((m) => what.endsWith(`· ${m.replace(/_\d+$/, '')}`))) v.draws += c / n;
  }
  const total = per.reduce((a, b) => a + b, 0) / per.length;
  return { perFrame: total, frames: per, byPass, finish, inMeshes, scenery, nonScenery: total - scenery, top: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, c]) => [k, c / n]) };
}

/** The Low check's texture side: the band's material, its textures, and the texels spanning the band's height. */
async function pageTexels(boxes) {
  const v = window.__cs.view, sc = v.scene, eng = sc.getEngine();
  const sx = eng.getRenderWidth() / innerWidth, sy = eng.getRenderHeight() / innerHeight;
  // The map's own meshes only (merged chunks `map_merged_*`, or a block of its own `map_<material>`): the sky box, the
  // backdrop and your own arms are in the way of a pick from where you stand (the sky box took one at Medium).
  const pred = (m) => m.isEnabled() && !!m.material && m.name.startsWith('map_');
  return boxes.map((b) => {
    const at = (p) => sc.pick(p[0] * sx, p[1] * sy, pred);
    const t = at(b.top), u = at(b.bot);
    if (!t?.hit || !u?.hit) return { id: b.id, picked: false };
    const mat = t.pickedMesh.material;
    const tex = (mat.getActiveTextures?.() ?? []).map((x) => {
      const s = x.getSize?.() ?? {};
      const it = x._texture ?? x.getInternalTexture?.();
      return { name: String(x.name ?? '').slice(0, 60), w: s.width, h: s.height, layers: it?.depth || it?.baseDepth || 1 };
    });
    const uvT = t.getTextureCoordinates?.(), uvB = u.getTextureCoordinates?.();
    const dv = uvT && uvB ? Math.abs(uvT.y - uvB.y) : null, du = uvT && uvB ? Math.abs(uvT.x - uvB.x) : null;
    // The biggest colour texture is the one the band reads by (albedo, or the pattern array's layer).
    const main = tex.filter((x) => x.h).sort((a, c) => c.w * c.h - a.w * a.h)[0];
    return { id: b.id, picked: true, mesh: t.pickedMesh.name.slice(0, 60), material: mat.name, sameMesh: t.pickedMesh === u.pickedMesh, uvTop: uvT && [uvT.x, uvT.y].map((n) => Math.round(n * 1000) / 1000), uvBottom: uvB && [uvB.x, uvB.y].map((n) => Math.round(n * 1000) / 1000), texels: main && dv !== null ? Math.round(Math.hypot(dv * main.h, du * main.w) * 10) / 10 : null, textures: tex.slice(0, 8) };
  });
}

const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const statsPage = await (await browser.newContext()).newPage();
const stats = (png, boxes) => statsPage.evaluate(pageStats, [png.toString('base64'), boxes]);
const results = [];
const save = () => writeFileSync(`${OUT}/readout.json`, JSON.stringify({ tag: TAG, finishes: FINISHES, band: BAND, y: Y, bays: BAYS, results }, null, 1));
for (const map of MAPS) for (const q of QUALITIES) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((g) => { try { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp'); localStorage.setItem('tiletrigger.firstPerson', 'arms'); } catch {} }, q);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  const t0 = Date.now();
  const log = (m) => console.log(`[${map} ${q} ${Math.round((Date.now() - t0) / 1000)} s] ${m}`);
  await page.goto(`http://127.0.0.1:${PORT}/?test=1&seed=1&god=1&offline=${map}&gamemode=core.tdm&bots=1`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  await page.evaluate(() => window.__sim.eval(((m, me) => { for (const c of m.slots) if (c && c.slot !== me.slot && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 }); return 1; }).toString()));
  await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 300000, polling: 1000 }).catch(() => log('warm-up not done in 5 min'));
  await page.addStyleTag({ content: '#hud, #crosshair, #message, #killfeed, #minimap, .hud, #scorebar, #mode-status, #chat { visibility: hidden !important; }' });
  await page.evaluate(() => { const v = window.__cs.view; v.scene.onBeforeRenderObservable.add(() => { for (const a of v.avatars?.values?.() ?? []) if (a.root?.isEnabled()) a.root.setEnabled(false); }); });
  log('in play');
  const views = [];
  let texels = null;
  for (const s of STOPS) {
    await page.evaluate(pagePlace, [s, true]);
    await sleep(2500);
    await page.evaluate(frames, 3);
    const boxes = await page.evaluate(pageBoxes, BANDS);
    const png = await page.screenshot({ type: 'png' });
    writeFileSync(`${OUT}/${map}-${q}-${s.name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 88 }));
    views.push({ stop: s.name, bands: await stats(png, boxes) });
    // The texels: each band from its own 6 m stop (the plaster band's from F1's, where it is in view).
    if (s.name.endsWith('-6m') && s.name !== 'W-6m') {
      const here = await page.evaluate(pageTexels, boxes.filter((b) => !b.behind && b.x0 > 0 && b.x1 < 1280 && b.y1 > 0 && b.y0 < 720));
      texels = { ...(texels ?? {}), ...Object.fromEntries(here.map((t) => [t.id, texels?.[t.id]?.picked ? texels[t.id] : t])) };
    }
    log(s.name);
  }
  await page.evaluate(pagePlace, [STOPS.find((s) => s.name === 'all-20m'), true]);
  await sleep(2500);
  await page.evaluate(frames, 3);
  const memory = await page.evaluate(pageMemory);
  const bandMeshes = {};
  for (const b of BANDS) {
    const t = texels?.[b.id];
    if (!t?.picked) continue;
    (bandMeshes[b.finish] ??= []).includes(t.mesh) || bandMeshes[b.finish].push(t.mesh);
  }
  const draws = await page.evaluate(pageDraws, [10, FINISHES, bandMeshes]);
  log(`draws ${draws.perFrame} (non-scenery ${draws.nonScenery}, finishes' own ${JSON.stringify(draws.finish)}, the meshes they draw in ${JSON.stringify(draws.inMeshes)}) memory ${JSON.stringify(memory)}`);
  // The strafe: 18 m back, 31 frames 4 cm apart.
  const strafe = [];
  const s0 = look([-0.6, 0, FACE - 18], [-0.6, Math.max(1.2, midY), FACE]);
  let union = null;
  const crops = [];
  for (let k = 0; k <= 30; k++) {
    const s = { ...s0, pos: [-0.6 + k * 0.04, 0, FACE - 18] };
    await page.evaluate(pagePlace, [s, true]);
    await sleep(350);
    await page.evaluate(frames, 2);
    const boxes = await page.evaluate(pageBoxes, STRIPED);
    if (!union) union = { x: Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.x0))) - 4), y: Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.y0))) - 6), x1: Math.min(1280, Math.ceil(Math.max(...boxes.map((b) => b.x1))) + 4), y1: Math.min(720, Math.ceil(Math.max(...boxes.map((b) => b.y1))) + 6) };
    const png = await page.screenshot({ type: 'png' });
    strafe.push(await stats(png, boxes));
    if (k % 3 === 0) crops.push((await page.screenshot({ type: 'png', clip: { x: union.x, y: union.y, width: union.x1 - union.x, height: union.y1 - union.y } })).toString('base64'));
  }
  const strip = await statsPage.evaluate(async (list) => {
    const imgs = await Promise.all(list.map(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); return i; }));
    const c = document.createElement('canvas');
    c.width = imgs[0].width; c.height = imgs.reduce((a, i) => a + i.height + 2, 0);
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    let y = 0;
    for (const i of imgs) { g.drawImage(i, 0, y); y += i.height + 2; }
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, crops);
  writeFileSync(`${OUT}/${map}-${q}-strafe-strip.jpg`, Buffer.from(strip, 'base64'));
  const r4 = (v) => Math.round(v * 10000) / 10000;
  const sd = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
  const pulse = STRIPED.map((b, i) => {
    const ms = strafe.map((f) => f[i].mean).filter((v) => v !== undefined);
    const ss = strafe.map((f) => f[i].sd).filter((v) => v !== undefined);
    if (!ms.length) return { id: b.id, frames: 0 };
    const step = ms.slice(1).map((v, j) => Math.abs(v - ms[j]));
    return { id: b.id, frames: ms.length, meanOfMean: r4(ms.reduce((x, y) => x + y, 0) / ms.length), sdOfMean: r4(sd(ms)), sdOfSd: r4(sd(ss)), maxStep: r4(Math.max(0, ...step)), maxStepAfterFirst: r4(Math.max(0, ...step.slice(1))), series: ms.map(r4), px: strafe[0][i].px };
  });
  // The Low check (every quality reports it; the bar is for Low): texels across the band, and its 20 m contrast.
  const far = views.find((v) => v.stop === 'all-20m')?.bands ?? [];
  const plasterSd = far.find((b) => b.id.startsWith('P '))?.sd ?? null;
  const lowCheck = STRIPED.filter((b) => !b.id.startsWith('P ')).map((b) => {
    const t = texels?.[b.id];
    const f = far.find((x) => x.id === b.id);
    const ratio = f?.sd !== undefined && plasterSd ? Math.round((f.sd / plasterSd) * 100) / 100 : null;
    return { id: b.id, texelsAcrossBand: t?.texels ?? null, material: t?.material ?? null, sameMesh: t?.sameMesh ?? null, sd20m: f?.sd ?? null, plasterSd20m: plasterSd, sdRatio: ratio, bandPx20m: f?.px?.[1] ?? null, survives: t?.texels != null && ratio != null ? t.texels >= 16 && ratio >= 2 : null };
  });
  results.push({ map, quality: q, views, memory, draws, strafe: pulse, texels, lowCheck });
  log(`low check ${JSON.stringify(lowCheck.map((c) => [c.id, c.texelsAcrossBand, c.sdRatio, c.survives]))}`);
  save();
  await ctx.close();
}
save();
await browser.close();
process.exit(0);
