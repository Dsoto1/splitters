// Client render profile: plays a map offline in headless Chromium and reports
// frame rate, draw calls, active meshes, triangles, lights, shadow casters and
// materials while the match runs (the player is kept alive and turns slowly).
// Usage: pnpm build && node tools/perf/client-perf.mjs [map ...]
//   PERF_BOTS=96 (players in all, split over two teams), PERF_MODE=core.tdm,
//   PERF_GRAPHICS=low|medium|high (default medium), PERF_SECONDS=10,
//   CHROMIUM=<browser binary>, PERF_PORT=4295, PERF_GPU=1 (use the machine's GPU instead of SwiftShader),
//   PERF_QUERY=env=1 (more URL parameters, e.g. the procedural environment renderer).
//
// PERF_STILL=1: a repeatable measurement instead (fixed cameras, no bots). The live sample above reads a
// bot match from wherever the player happens to be, so its counts swing by half between runs of an unchanged
// map. This mode starts the deterministic match (?test=1) on the page's own thread, takes every other
// player out, and holds the game's own camera at four viewpoints in turn, worked out from the map file
// alone (no per-map table): two overviews from opposite corners of the play area looking at its middle,
// and two at eye height, from the spawn nearest the middle looking at the farthest spawn and from the
// farthest spawn looking at the middle. At each it gives the view's models and textures up to 20 s to
// arrive, then waits until draw calls, active and total meshes,
// triangles, shadow casters and materials have stopped changing: the middle reading of the last
// PERF_STILL_FRAMES frames (default 8) agrees with that of the frames before them, within 1% (at most
// PERF_STILL_WAIT seconds, default 90, then the row says "no"), and prints one row a view (that middle
// reading, with the range of the frames when they differed) plus the map's mean. No frame rate: nothing is
// timed. PERF_BOTS, PERF_SECONDS and PERF_MODE are not used (the map's own mode runs).
// Effects are left out (flame sprites and particle bursts animate, so their draws never stop changing):
// PERF_STILL_FX=1 keeps them. PERF_SHOTS=<folder> also saves a picture of each view (to check what a camera sees).
// PERF_STILL_EXTRA adds views (JSON, see stillViews; a view may set its own `fov`, radians). PERF_DSF=2 renders at that
// device scale factor and PERF_SIZE=1280x720 sets the viewport (pictures for the owner); PERF_NOGUN=1 hides the
// first-person weapon and arms (their draws then leave the counts too). PERF_BREAKDOWN=1 also prints each view's draws by pass (main view,
// shadow map, sun shafts, reflections) and by the mesh drawing them (names, digits stripped; PERF_BREAKDOWN_TOP=40), and the
// shadow casters the column counts, by name. PERF_SPLIT=1 prints each view's frame split (render, shadow pass, mesh
// evaluation, game JS; ms on this machine) and the shadow pass's own draws over 40 frames; PERF_WALK=<m> then walks the
// camera that far ahead and prints the same over the walk (static shadow cache redraws, levels of detail changing).
//
// PERF_SEATS=1|2|3|4: real split screen (docs/perf/2026-12-13-split-baseline.md): a bot match with `?seats=N`, so each seat
// is its own player with its own camera, HUD, first-person gun and prediction (not `?views=N`, which draws one camera N
// times). Both players are kept alive and turn a quarter turn a second, each its own way. PERF_PLACE=near (seat 2 four
// metres from seat 1, looking the same way), far (seat 2 at the spawn farthest from seat 1) or fight (seat 1 put
// beside a living bot every PERF_ROAM seconds, default 4, seat 2 near it: a firefight in both views). PERF_GOVERN=0
// (held off, a driven page's default), 1 (held at its most) or auto. Over PERF_SECONDS (after PERF_WARM, default 15) it
// prints frame time (median, p95, p99, 1 % low, frames over 50 ms), the game's JS and render (perfProbe), the game's
// per-system split, and per camera: draw calls, active meshes, the seat's own first-person meshes in view, triangles,
// the time from the camera's start to its end, its post-processes; the shared part before the cameras; garbage
// collection (a CDP trace: scavenges and full collections, ms a second); and with PERF_ALLOC=1 the allocations by our
// own functions (MB a second; PERF_ALLOC=survivors then also profiles, over PERF_SURVIVE_S seconds (default 60) with a GC
// trace beside it, only what outlived the scavenges: what fills the old space between full collections; PERF_ALLOC_RAW=<prefix> keeps the profiles; PERF_SOURCEMAPS=<a build made with
// `vite build --sourcemap`> names minified frames by source file and line; PERF_CPU=1 a CPU profile, PERF_DOM=1 a DOM
// census). PERF_COUNT=worldPlanes,... counts calls a frame of those GameView methods; PERF_COUNT_ANIM=setDormant,play,...
// those of CharacterAnimator (setDormant: real changes only).
// PERF_CAMERA_ORDER=reverse draws the views the other way round (T03: each view's accounting mustn't change).
// PERF_PROPCELLS=1 counts the merged prop squares' level changes and the index lists they set again unchanged (R05).
// PERF_AT=x,z,yaw[,pitch];... (PERF_SEATS mode): each seat put at that point (the nearest walkable) and held at that heading
// (radians; a pitch too if given), in seat order, instead of PERF_PLACE and turning. PERF_SHOTS=<folder> then also saves
// a picture of the screen at the end of the measurement.
// PERF_MIRROR=1 (PERF_SEATS mode): the water mirror's passes a frame, the camera each was drawn for, its draws and time a pass
// (High's still water; `PERF_QUERY=perfoff=watermirror` measures without it: docs/perf/2026-12-20-split-mirror.md).
// PERF_UNASSIGNED=1 prints the stacks of the draws the accounting leaves unassigned (counted).
// PERF_CENSUS=1: per camera, the active-mesh walk's candidates, still and moving, and what a grid of the still ones
// would leave it (plan A of docs/perf/2026-12-13-split-baseline.md). PERF_STILLS=<s>: the switched-on meshes not frozen that
// didn't move in that many seconds, by name (what could be frozen). PERF_JSON=<file> appends each run's numbers as a JSON line. Software rendering: frame times are diagnostic; counts
// (draws, meshes, triangles), allocations and GC are what compare.
//
// SwiftShader renders on the CPU, so its frame rate is far below a real GPU's;
// compare runs on the same machine, and lean on draw calls, meshes and triangles.
import { spawn } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { alloc, cpu, gc, useSourceMaps } from './cdpSteps.mjs';
import { cameraAccount } from './cameraAccount.mjs';
useSourceMaps(process.env.PERF_SOURCEMAPS);

const maps = process.argv.slice(2).length ? process.argv.slice(2) : ['norman_shores', 'apex_ring'];
const PORT = process.env.PERF_PORT ?? '4295';
const BOTS = Number(process.env.PERF_BOTS ?? 96);
const MODE = process.env.PERF_MODE ?? 'core.tdm';
const GRAPHICS = process.env.PERF_GRAPHICS ?? 'medium';
const SECONDS = Number(process.env.PERF_SECONDS ?? 10);
const CLIENT = `http://localhost:${PORT}`;
const QUERY = process.env.PERF_QUERY ? `&${process.env.PERF_QUERY}` : '';
const STILL = process.env.PERF_STILL === '1';
const STILL_FRAMES = Math.max(2, Number(process.env.PERF_STILL_FRAMES ?? 8));
const STILL_WAIT = Number(process.env.PERF_STILL_WAIT ?? 90);
const SEATS = Number(process.env.PERF_SEATS ?? 0);

/**
 * The still mode's viewpoints, from the map file alone: the play area is the map's boundary, else what its
 * tiles and spawns cover. Eye-height views name a spawn by its index; its position is read in the page from
 * the loaded map (spawns are laid on the ground there).
 */
function stillViews(map) {
  const cell = map.classicStructure?.cellSize ?? 8;
  const spawns = map.entities.map((e, index) => ({ e, index })).filter(({ e }) => e.kind === 'spawn');
  let a = map.bounds ? { x0: map.bounds.min[0], z0: map.bounds.min[1], x1: map.bounds.max[0], z1: map.bounds.max[1] } : null;
  if (!a) {
    a = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
    const grow = (x, z, r) => (a = { x0: Math.min(a.x0, x - r), z0: Math.min(a.z0, z - r), x1: Math.max(a.x1, x + r), z1: Math.max(a.z1, z + r) });
    for (const t of map.classicStructure?.tiles ?? []) grow(t.x * cell, t.y * cell, cell / 2);
    for (const { e } of spawns) grow(e.position[0], e.position[2], 4);
    if (!Number.isFinite(a.x0)) a = { x0: -20, z0: -20, x1: 20, z1: 20 };
  }
  const cx = (a.x0 + a.x1) / 2;
  const cz = (a.z0 + a.z1) / 2;
  const diag = Math.hypot(a.x1 - a.x0, a.z1 - a.z0);
  const ys = spawns.map(({ e }) => e.position[1]);
  const top = ys.length ? Math.max(...ys) : 0;
  const mid = ys.length ? [...ys].sort((p, q) => p - q)[Math.floor(ys.length / 2)] : 0;
  // Overviews: a tenth of the way in from a corner, a quarter of the diagonal up (12 to 60 m) above the highest spawn.
  const up = top + Math.max(12, Math.min(60, diag * 0.25));
  const corner = (fx, fz) => ({ eye: [a.x0 + (a.x1 - a.x0) * fx, up, a.z0 + (a.z1 - a.z0) * fz], target: [cx, mid, cz] });
  const views = [
    { name: 'overview SW', ...corner(0.1, 0.1) },
    { name: 'overview NE', ...corner(0.9, 0.9) },
  ];
  if (spawns.length) {
    const d = ({ e }) => Math.hypot(e.position[0] - cx, e.position[2] - cz);
    // Ties go to the earlier spawn, so the choice never depends on sort order.
    const pick = (better) => spawns.reduce((b, s) => (better(d(s), d(b)) ? s : b));
    const near = pick((p, q) => p < q);
    const far = pick((p, q) => p > q);
    views.push({ name: 'eye, middle spawn', spawn: near.index, toSpawn: far.index });
    views.push({ name: 'eye, far spawn', spawn: far.index, target: [cx, mid + 1.7, cz] });
  }
  // PERF_STILL_EXTRA: more views for one map, as JSON: [{ "name", "spawn" (index) or "eye" [x, y, z], and "target"
  // [x, y, z], "toSpawn" (index) or "look" [dx, dy, dz] from the eye }] (e.g. a view into the sun for its shafts).
  // PERF_STILL_EXTRA_ONLY=1: those views alone (pictures of chosen spots).
  if (process.env.PERF_STILL_EXTRA) views.push(...JSON.parse(process.env.PERF_STILL_EXTRA));
  return process.env.PERF_STILL_EXTRA_ONLY === '1' ? views.slice(views.length - JSON.parse(process.env.PERF_STILL_EXTRA ?? '[]').length) : views;
}

// PERF_DIST=<folder>: the build to serve (default packages/client/dist), e.g. a copy of the build before a change.
const preview = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', ...(process.env.PERF_DIST ? ['--outDir', process.env.PERF_DIST] : [])], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-preview.pid, 'SIGTERM');
  } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(CLIENT)).ok) break;
  } catch {}
  await sleep(200);
}

/** PERF_STILL=1: one map from its fixed cameras, with nobody else in it. */
async function measureStill(id, ctx, page, errors) {
  const map = JSON.parse(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8'));
  // The match on the page's own thread, so the other players can be taken out (window.__match).
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('tiletrigger.sim', 'main');
    } catch {}
  });
  await page.goto(`${CLIENT}/?offline=${id}&test=1&god=1${QUERY}`);
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) ok = await page.waitForFunction(() => window.__match && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 10000 }).then(() => true, () => false);
  if (!ok) return void console.log(`${id}: match did not start ${errors.join('; ')}`);
  // Pictures of the views (PERF_SHOTS=<folder>) without the menus over them.
  if (process.env.PERF_SHOTS) await page.addStyleTag({ content: '#hud, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast { display: none !important; }' });
  await page.evaluate(([fx, bdOn, gunOff]) => {
    const m = window.__match;
    const view = window.__cs.view;
    const me = m.slots[window.__cs.slot];
    // Nobody else, for good; and nothing ends the player's life or the match's view of it.
    const clear = () => {
      for (const c of m.slots) if (c && c.slot !== window.__cs.slot && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
      if (me) me.health = 100;
      for (const [slot, a] of view.avatars ?? []) {
        if (slot === window.__cs.slot) continue;
        a.root?.setEnabled(false);
        a.placeholder?.setEnabled(false);
        a.ragdoll?.root?.setEnabled?.(false);
      }
      view.clearCorpses?.();
    };
    clear();
    // Per-frame counts, and the game's own camera held where the measurement wants it: the game still places
    // it every frame (plants, the environment renderer, shadows and prop flames all follow it), only the pose is ours.
    const scene = view.scene;
    const engine = scene.getEngine();
    const still = (window.__still = { pose: null, frames: [], draws: 0 });
    const counter = engine._drawCalls;
    const add = counter?.addCount?.bind(counter);
    // PERF_BREAKDOWN=1: each draw put down to its pass (the main view, a shadow map, a reflection) and to the mesh
    // drawing it (by name, digits stripped), so a view's draws can be traced to what makes them.
    const bd = bdOn ? { pass: '', mesh: null, frame: new Map(), last: new Map() } : null;
    still.bd = bd;
    if (counter && add) counter.addCount = (n, f) => {
      still.draws += n;
      if (bd) {
        const k = `${bd.pass || 'main'}|${bd.mesh ? bd.mesh.name.replace(/[0-9]+/g, '#').slice(0, 48) : '(no mesh: post, sprites, layers)'}`;
        bd.frame.set(k, (bd.frame.get(k) ?? 0) + n);
      }
      return add(n, f);
    };
    if (bd) {
      const own = (o, key) => {
        for (let p = Object.getPrototypeOf(o); p; p = Object.getPrototypeOf(p)) if (Object.prototype.hasOwnProperty.call(p, key)) return p;
        return null;
      };
      // A mesh's draws all go through _processRendering: the main view's (render) and each pass's own (shadow maps,
      // the sun's rays) that skip render.
      const meshProto = own(scene.meshes.find((m) => typeof m._processRendering === 'function' && !m.isAnInstance), '_processRendering');
      const draw = meshProto._processRendering;
      meshProto._processRendering = function (...a) {
        const was = bd.mesh;
        bd.mesh = a[0]?.getClassName ? a[0] : this;
        try {
          return draw.apply(this, a);
        } finally {
          bd.mesh = was;
        }
      };
      const rtts = [];
      for (const l of scene.lights) { const sm = l.getShadowGenerator?.()?.getShadowMap(); if (sm) rtts.push(sm); }
      const rttProto = rtts.length ? own(rtts[0], 'render') : null;
      if (rttProto) {
        const render = rttProto.render;
        rttProto.render = function (...a) {
          const was = bd.pass;
          bd.pass = this.name.replace(/[0-9]+/g, '#').slice(0, 32);
          try {
            return render.apply(this, a);
          } finally {
            bd.pass = was;
          }
        };
      }
    }
    const setCamera = view.setCamera.bind(view);
    view.setCamera = (eye, yaw, pitch, fov, roll) => (still.pose ? setCamera(still.pose.eye, still.pose.yaw, still.pose.pitch, still.pose.fov, 0) : setCamera(eye, yaw, pitch, fov, roll));
    // Effects animate (a fire's flame sprites, particle bursts), so their draws never stop changing: left out, unless
    // PERF_STILL_FX=1 asks for them (the rows then read the middle of what was seen, a few percent apart run to run).
    const noFx = !fx;
    const noGun = gunOff;
    if (noFx) scene.particlesEnabled = false;
    scene.onBeforeRenderObservable.add(() => {
      // Before every frame: a mode that starts a new round brings its players back.
      clear();
      if (noGun) for (const mesh of scene.meshes) if (mesh.renderingGroupId === 1 && mesh.isEnabled(false)) mesh.setEnabled(false);
      if (noFx) for (const mesh of scene.meshes) if (mesh.isEnabled(false) && /^(gv_|sc_flame)/.test(mesh.name)) mesh.setEnabled(false);
      still.draws = 0;
      still.shadowDraws = 0;
      if (bd) {
        if (bd.frame.size) bd.last = bd.frame;
        bd.frame = new Map();
      }
    });
    // The shadow pass's own draws a frame (every cascade), for PERF_SPLIT's line.
    for (const l of scene.lights) {
      const sm = l.getShadowGenerator?.()?.getShadowMap();
      if (!sm) continue;
      let at = 0;
      sm.onBeforeBindObservable.add(() => (at = still.draws));
      sm.onAfterUnbindObservable.add(() => (still.shadowDraws += still.draws - at));
    }
    scene.onAfterRenderObservable.add(() => {
      let casters = 0;
      for (const l of scene.lights) {
        const sm = l.getShadowGenerator?.()?.getShadowMap();
        const list = sm?.renderList ?? [];
        casters += (sm?.getCustomRenderList ? sm.getCustomRenderList(0, list, list.length)?.length : undefined) ?? list.length;
      }
      still.frames.push([still.draws, scene.getActiveMeshes().length, scene.meshes.length, scene.getActiveIndices() / 3, casters, scene.materials.length, still.shadowDraws ?? 0]);
      if (still.frames.length > 400) still.frames.splice(0, 200);
    });
  }, [process.env.PERF_STILL_FX === '1', process.env.PERF_BREAKDOWN === '1', process.env.PERF_NOGUN === '1']);
  const sums = [0, 0, 0, 0, 0, 0];
  let n = 0;
  for (const v of stillViews(map)) {
    const pose = await page.evaluate((v) => {
      const ents = window.__match.map.entities;
      const at = (i) => ents[i].position;
      const eye = v.eye ?? [at(v.spawn)[0], at(v.spawn)[1] + 1.7, at(v.spawn)[2]];
      const t = v.look ? eye.map((x, i) => x + v.look[i]) : (v.target ?? [at(v.toSpawn)[0], at(v.toSpawn)[1] + 1.7, at(v.toSpawn)[2]]);
      const dx = t[0] - eye[0];
      const dy = t[1] - eye[1];
      const dz = t[2] - eye[2];
      const flat = Math.hypot(dx, dz);
      // Yaw 0 looks along +Z; a view straight at its own spot looks north instead.
      const pose = { eye: { x: eye[0], y: eye[1], z: eye[2] }, yaw: flat > 0.01 ? Math.atan2(dx, dz) : 0, pitch: flat > 0.01 ? Math.atan2(dy, flat) : 0, fov: v.fov ?? 1.35 };
      window.__still.pose = pose;
      window.__still.frames.length = 0;
      return pose;
    }, v);
    // Models and textures the view asks for first (a prop's full detail comes in after its stand-in): up to 20 s.
    await page.waitForFunction(() => window.__still.frames.length >= 2 && window.__cs.view.scene.isReady() && !window.__cs.view.scene.isLoading, null, { timeout: 20000, polling: 250 }).catch(() => {});
    await page.evaluate(() => (window.__still.frames.length = 0));
    // Settled: the middle reading of the last PERF_STILL_FRAMES frames agrees with that of the frames before them, on
    // every count (within 1%, or 2 of anything). Middle readings, because some things never hold still: the shadow
    // map draws a changing share of its casters on some maps, and a frame now and then has 10% more draws than its
    // neighbours.
    const settled = await page.waitForFunction((k) => {
      const f = window.__still.frames;
      if (f.length < 2 * k) return false;
      const mid = (rows, j) => rows.map((r) => r[j]).sort((p, q) => p - q)[Math.floor(rows.length / 2)];
      const now = f.slice(-k);
      const before = f.slice(-2 * k, -k);
      for (let j = 0; j < 6; j++) {
        const a = mid(now, j);
        const b = mid(before, j);
        if (Math.abs(a - b) > Math.max(2, 0.01 * Math.max(a, b))) return false;
      }
      return true;
    }, STILL_FRAMES, { timeout: STILL_WAIT * 1000, polling: 250 }).then(() => true, () => false);
    const { last, lo, hi } = await page.evaluate((k) => {
      const f = window.__still.frames.slice(-k);
      const col = (j) => f.map((r) => r[j]).sort((p, q) => p - q);
      // The middle reading of the last frames (the same as every one of them when settled).
      return { last: f[0].map((_, j) => col(j)[Math.floor(f.length / 2)]), lo: f[0].map((_, j) => col(j)[0]), hi: f[0].map((_, j) => col(j)[f.length - 1]) };
    }, STILL_FRAMES);
    if (process.env.PERF_SHOTS) await page.screenshot({ path: `${process.env.PERF_SHOTS}/${id}-${GRAPHICS}-${v.name.replace(/[^a-z]+/gi, '_')}.png`, timeout: 180000 }).catch(() => {});
    const span = lo[0] === hi[0] && lo[1] === hi[1] && lo[4] === hi[4] ? '' : ` (draws ${lo[0]} to ${hi[0]}, meshes ${lo[1]} to ${hi[1]}, casters ${lo[4]} to ${hi[4]})`;
    const range = `${settled ? 'yes' : 'no'}${span}`;
    // PERF_DEBUG: what came and went between the last two frames (by mesh name, digits stripped).
    if (process.env.PERF_DEBUG && span) console.log(`  varies: ${await page.evaluate(async () => {
      const scene = window.__cs.view.scene;
      const names = () => {
        const a = scene.getActiveMeshes();
        const m = new Map();
        for (let i = 0; i < a.length; i++) { const k = a.data[i].name.replace(/[0-9]+/g, '#').slice(0, 40); m.set(k, (m.get(k) ?? 0) + 1); }
        return m;
      };
      const seen = new Map();
      for (let n = 0; n < 6; n++) {
        for (const [k, c] of names()) { const s = seen.get(k) ?? [Infinity, -Infinity]; seen.set(k, [Math.min(s[0], c), Math.max(s[1], c)]); }
        const f = scene.getFrameId();
        await new Promise((r) => { const t = setInterval(() => { if (scene.getFrameId() > f) { clearInterval(t); r(); } }, 50); });
        for (const k of seen.keys()) if (!names().has(k)) seen.set(k, [0, seen.get(k)[1]]);
      }
      return [...seen].filter(([, [a, b]]) => a !== b).map(([k, [a, b]]) => `${k} ${a}-${b}`).join(', ') || 'no mesh (draws only)';
    })}`);
    if (process.env.PERF_BREAKDOWN === '1') console.log(await page.evaluate((top) => {
      const last = window.__still.bd?.last ?? new Map();
      const passes = new Map();
      for (const [k, n] of last) { const p = k.split('|')[0]; passes.set(p, (passes.get(p) ?? 0) + n); }
      const lines = [`  passes: ${[...passes].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(', ')}`];
      for (const [p] of [...passes].sort((a, b) => b[1] - a[1])) {
        const rows = [...last].filter(([k]) => k.split('|')[0] === p).sort((a, b) => b[1] - a[1]).slice(0, top);
        lines.push(`  ${p}: ${rows.map(([k, n]) => `${k.split('|')[1]} ${n}`).join(' | ')}`);
      }
      // The shadow casters the map's list holds this frame (what the Shadow casters column counts), by mesh name.
      const scene = window.__cs.view.scene;
      const names = new Map();
      for (const l of scene.lights) {
        const sm = l.getShadowGenerator?.()?.getShadowMap();
        const list = sm?.renderList ?? [];
        for (const m of (sm?.getCustomRenderList ? sm.getCustomRenderList(0, list, list.length) : null) ?? list) {
          const k = m.name.replace(/[0-9]+/g, '#').slice(0, 48);
          names.set(k, (names.get(k) ?? 0) + 1);
        }
      }
      lines.push(`  casters: ${[...names].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, n]) => `${k} ${n}`).join(' | ')}`);
      return lines.join('\n');
    }, Number(process.env.PERF_BREAKDOWN_TOP ?? 40)));
    // PERF_SPLIT=1: the page's own time a frame at this view (the frame split of docs/PERF_TOOLS.md, on this machine:
    // SwiftShader's numbers are for comparing runs, not real hardware), and the shadow pass's draws, over 40 frames.
    // PERF_WALK=<m>: then the camera walks that far ahead at 0.1 m a frame (cascades move, levels of detail change) and
    // the same is read over the walk: what a still view hides (the static shadow cache redraws as the camera moves).
    if (process.env.PERF_SPLIT === '1' || process.env.PERF_WALK) {
      const split = async (walk) => page.evaluate(async (walk) => {
        const perf = window.__perf;
        perf.use('client-perf', true);
        perf.keep = 0;
        const scene = window.__cs.view.scene;
        const pose = window.__still.pose;
        const start = { ...pose.eye };
        const frames = walk ? Math.round(walk / 0.1) : 40;
        const dir = { x: Math.sin(pose.yaw), z: Math.cos(pose.yaw) };
        const nextFrame = () => new Promise((r) => { const f = scene.getFrameId(); const t = setInterval(() => { if (scene.getFrameId() > f) { clearInterval(t); r(); } }, 5); });
        await nextFrame();
        // The CPU spent a frame in three of the renderer's per-frame chores (docs/PERF_DRAWS_2026-11-23.md): the shadow
        // map's list of casters (atmosphere.ts), the cascades' box round the casters, and the light container's
        // readiness, asked for every lit draw (`?perfoff=casterlist,casterbounds,lightready` for the old paths).
        const hot = { list: [0, 0], box: [0, 0], ready: [0, 0] };
        const undo = [];
        const wrap = (obj, key, slot) => {
          if (!obj || typeof obj[key] !== 'function') return;
          const had = Object.prototype.hasOwnProperty.call(obj, key);
          const fn = obj[key];
          obj[key] = function (...a) {
            const t = performance.now();
            try {
              return fn.apply(this, a);
            } finally {
              hot[slot][0] += performance.now() - t;
              hot[slot][1]++;
            }
          };
          undo.push(() => (had ? (obj[key] = fn) : delete obj[key]));
        };
        for (const l of scene.lights) {
          const sg = l.getShadowGenerator?.();
          if (sg) {
            wrap(sg.getShadowMap(), 'getCustomRenderList', 'list');
            wrap(sg, '_computeShadowCastersBoundingInfo', 'box');
          }
          if (l.getClassName?.() === 'ClusteredLightContainer') wrap(l, '_isReady', 'ready');
        }
        perf.reset();
        window.__still.frames.length = 0;
        for (let i = 0; i < frames; i++) {
          if (walk) pose.eye = { x: start.x + dir.x * 0.1 * (i + 1), y: start.y, z: start.z + dir.z * 0.1 * (i + 1) };
          await nextFrame();
        }
        for (const u of undo) u();
        const f = perf.frames.slice(1);
        const rows = window.__still.frames.slice(1);
        pose.eye = start;
        perf.use('client-perf', false);
        const avg = (g) => (f.length ? f.reduce((n, x) => n + g(x), 0) / f.length : 0);
        const ravg = (j) => (rows.length ? rows.reduce((n, r) => n + r[j], 0) / rows.length : 0);
        return { n: f.length, render: avg((x) => x.render), shadow: avg((x) => x.sys[7]), cull: avg((x) => x.sys[9]), post: avg((x) => x.sys[8]), js: avg((x) => x.js), draws: ravg(0), casters: ravg(4), shadowDraws: ravg(6), shadowMax: Math.max(0, ...rows.map((r) => r[6])), tris: ravg(3), hot: Object.fromEntries(Object.entries(hot).map(([k, [ms, calls]]) => [k, [ms / Math.max(1, frames), calls / Math.max(1, frames)]])) };
      }, walk);
      const say = (label, r) => console.log(`  ${label}: render ${r.render.toFixed(1)} ms (shadow ${r.shadow.toFixed(1)}, cull ${r.cull.toFixed(1)}, post ${r.post.toFixed(1)}) · game js ${r.js.toFixed(1)} ms · draws ${r.draws.toFixed(0)} · shadow draws ${r.shadowDraws.toFixed(1)} (max ${r.shadowMax}) · casters ${r.casters.toFixed(0)} · ${(r.tris / 1e6).toFixed(3)} M tris · ${r.n} frames · a frame: shadow list ${r.hot.list[0].toFixed(3)} ms, casters' box ${r.hot.box[0].toFixed(3)} ms, lights ready ${r.hot.ready[0].toFixed(3)} ms (${r.hot.ready[1].toFixed(0)} asks)`);
      say('still', await split(0));
      if (process.env.PERF_WALK) say(`walk ${process.env.PERF_WALK} m`, await split(Number(process.env.PERF_WALK)));
    }
    const row = `| ${id} | ${GRAPHICS} | ${v.name} | ${last[0]} | ${last[1]} / ${last[2]} | ${(last[3] / 1e6).toFixed(3)} M | ${last[4]} | ${last[5]} | ${range} |`;
    console.log(row, process.env.PERF_DEBUG ? JSON.stringify(pose) : '');
    rows.push(row);
    last.forEach((x, j) => (sums[j] += x));
    n++;
  }
  if (n) {
    const m = sums.map((x) => x / n);
    rows.push(`| ${id} | ${GRAPHICS} | **mean of ${n}** | ${m[0].toFixed(0)} | ${m[1].toFixed(0)} / ${m[2].toFixed(0)} | ${(m[3] / 1e6).toFixed(3)} M | ${m[4].toFixed(0)} | ${m[5].toFixed(0)} | |`);
    console.log(rows[rows.length - 1], errors.length ? `errors: ${errors.join('; ')}` : '');
  }
}

/** PERF_SEATS=1-4: a bot match with real seats, measured per camera (see the top of this file). */
async function measureSeats(id, ctx, page, errors) {
  const place = process.env.PERF_PLACE ?? 'near';
  const govern = process.env.PERF_GOVERN ?? '0';
  const warm = Number(process.env.PERF_WARM ?? 15);
  const roam = Number(process.env.PERF_ROAM ?? 4);
  const counted = (process.env.PERF_COUNT ?? 'worldPlanes,worldCameras').split(',').filter(Boolean);
  const seatQ = SEATS > 1 ? `&seats=${SEATS}` : '';
  await page.goto(`${CLIENT}/?offline=${id}&gamemode=${MODE}&bots=${BOTS}&god=1&govern=${govern}${seatQ}${QUERY}`);
  let ok = false;
  // Checked from here every 2 s (a page's own polling was starved by St. Jasper's slow frames in software).
  page.on('crash', () => errors.push('the page crashed'));
  const ready = (n) => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && (n < 2 || window.__couch?.seats?.[0]?.slot >= 0);
  for (let i = 0; i < 450 && !ok && !page.isClosed(); i++) {
    ok = await page.evaluate(ready, SEATS).catch(() => false);
    if (!ok) await sleep(2000);
    if (!ok && process.env.PERF_DEBUG && i % 15 === 0) console.log(`${id}: waiting (${await page.evaluate(() => `${window.__cs?.phase ? window.__cs.phase() : 'no session'}, inventory ${window.__cs?.local?.inventory?.size ?? '-'}, seat 2 slot ${window.__couch?.seats?.[0]?.slot ?? '-'}`).catch((e) => e.message)})`);
  }
  if (!ok) {
    if (process.env.PERF_SHOTS) await page.screenshot({ path: `${process.env.PERF_SHOTS}/nostart-${id}.png` }).catch(() => {});
    return void console.log(`${id}: match did not start ${errors.join('; ')}`);
  }
  // Both players kept alive; placed as PERF_PLACE asks (in the match's own thread or worker: window.__sim.eval).
  await page.evaluate(
    ([where, every, atList]) => {
      const slots = [window.__cs.slot, ...(window.__couch?.seats ?? []).map((o) => o.slot)];
      const run = (fn, arg) => window.__sim?.eval(fn.toString(), arg).catch(() => 0);
      const keep = (m, _me, ss) => {
        for (const s of ss) {
          const c = m.slots[s];
          // (Invulnerable too, as `?test=1&god=1` makes the first player: a blast's one hit otherwise still kills.)
          if (c) Object.assign(c, { health: 100, invulnerable: true });
          // (Never idle: a seat that only turns would be handed to a bot after 90 s, and its prediction then replays 120
          // unacknowledged inputs a reconcile, which is not what a playing seat costs.)
          m.resetIdle?.(s);
        }
        return 0;
      };
      setInterval(() => run(keep, slots), 100);
      // Seat 2 beside seat 1 (near), at the spawn farthest from it (far); in a fight, seat 1 beside a living bot first.
      const put = (m, _me, a) => {
        const [s1, s2, mode, k, more, atList] = a;
        const one = m.slots[s1];
        const two = s2 === undefined ? null : m.slots[s2];
        if (!one) return 0;
        const at = (c, p) => {
          const q = m.nav.closestPoint(p, { x: 4, y: 10, z: 4 });
          if (q) c.move = { ...c.move, pos: { x: q.x, y: q.y + 0.05, z: q.z }, velY: 0, grounded: true };
        };
        // PERF_AT: every seat at its own point, in seat order (the mode's placing left out).
        if (atList) {
          [s1, s2, ...(more ?? [])].forEach((s, i) => {
            const c = s === undefined ? null : m.slots[s];
            const w = atList[i];
            if (c && w) at(c, { x: w[0], y: 0, z: w[1] });
          });
          return 1;
        }
        if (mode === 'fight') {
          const others = m.combatants().filter((c) => c.alive && c !== one && c !== two && !c.mount);
          const o = others[k % Math.max(1, others.length)];
          if (o) at(one, { x: o.move.pos.x + Math.cos(k * 2.4) * 6, y: o.move.pos.y, z: o.move.pos.z + Math.sin(k * 2.4) * 6 });
        }
        if (!two) return 1;
        const p = one.move.pos;
        if (mode === 'far') {
          const spawns = m.map.entities.filter((e) => e.kind === 'spawn');
          let best = null;
          let d = -1;
          for (const e of spawns) {
            const dd = Math.hypot(e.position[0] - p.x, e.position[2] - p.z);
            if (dd > d) [best, d] = [e, dd];
          }
          if (best) at(two, { x: best.position[0], y: best.position[1], z: best.position[2] });
        } else at(two, { x: p.x + 4, y: p.y, z: p.z });
        // Seats 3 and 4 (PERF_SEATS=3|4): four metres from seat 1 the other ways.
        (more ?? []).forEach((s, i) => {
          const c = m.slots[s];
          if (c) at(c, { x: p.x + (i ? -4 : 0), y: p.y, z: p.z + (i ? 0 : 4) });
        });
        return 1;
      };
      let k = 0;
      const step = () => run(put, [slots[0], slots[1], where, k++, slots.slice(2), atList]);
      step();
      setInterval(step, (where === 'fight' ? every : 5) * 1000);
      // Each seat turns a quarter turn a second, the second the other way.
      const t0 = performance.now();
      setInterval(() => {
        // PERF_AT: each seat held at its own heading instead.
        if (atList) {
          const aim = (input, w) => {
            input.yaw = w[2];
            if (w[3] !== undefined) input.pitch = w[3];
          };
          if (window.__cs.local?.state && atList[0]) aim(window.__cs.input, atList[0]);
          (window.__couch?.seats ?? []).forEach((o, i) => {
            if (o.seat?.input && atList[i + 1]) aim(o.seat.input, atList[i + 1]);
          });
          return;
        }
        const a = ((performance.now() - t0) / 1000) * (Math.PI / 2);
        if (window.__cs.local?.state) window.__cs.input.yaw = a;
        (window.__couch?.seats ?? []).forEach((o, i) => {
          if (o.seat?.input) o.seat.input.yaw = (i % 2 ? a : -a) + Math.PI * (i + 1) * 0.5;
        });
      }, 16);
    },
    [place, roam, process.env.PERF_AT ? process.env.PERF_AT.split(';').map((w) => w.split(',').map(Number)) : null],
  );
  // Settled first: right after the start a slow machine's match worker runs seconds behind, every seat holds up to 120
  // unacknowledged inputs and each reconcile replays them all (St. Jasper's, two seats, software rendering: minutes of
  // ~95 ms a frame in message handling). Measured once every seat's unacknowledged inputs stay under PERF_SETTLE
  // (default 30) for two checks running, at most PERF_SETTLE_MAX seconds (default 600).
  // PERF_TRACE=<s>: first, every second for that long, each seat's unacknowledged inputs and, with the match on the
  // page's thread (PERF_QUERY=sim=main), the sim loop's ticks, dropped ticks and slowest wake that second;
  // PERF_THROTTLE=<n> slows the page's CPU n times (CDP) from the start: a slower machine, or one under load.
  if (process.env.PERF_THROTTLE || process.env.PERF_TRACE) {
    const tc = await ctx.newCDPSession(page);
    if (process.env.PERF_THROTTLE) await tc.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.PERF_THROTTLE) });
    const end = Date.now() + Number(process.env.PERF_TRACE ?? 0) * 1000;
    const tt0 = Date.now();
    await page.evaluate(() => globalThis.__simWake?.reset());
    while (Date.now() < end && !page.isClosed()) {
      await sleep(1000);
      const r = await page
        .evaluate(() => {
          const w = globalThis.__simWake;
          const seats = [window.__cs.local, ...(window.__couch?.seats ?? []).map((o) => o.seat.local)].map((l) => l?.pendingCount ?? 0);
          const out = { seats, ticks: w?.ticks ?? null, dropped: w?.dropped ?? null, maxWakeMs: w ? Math.round(w.maxWakeMs) : null };
          w?.reset();
          return out;
        })
        .catch(() => null);
      if (r) console.log(`  trace ${Math.round((Date.now() - tt0) / 1000)} s: unacknowledged ${JSON.stringify(r.seats)}${r.ticks !== null ? `; sim ticks ${r.ticks}, dropped ${r.dropped}, slowest wake ${r.maxWakeMs} ms` : ''}`);
    }
  }
  const settleT0 = Date.now();
  const settleMax = Number(process.env.PERF_SETTLE_MAX ?? 600) * 1000;
  const settleUnder = Number(process.env.PERF_SETTLE ?? 30);
  let calm = 0;
  let pending = null;
  while (Date.now() - settleT0 < settleMax && calm < 2 && !page.isClosed()) {
    pending = await page.evaluate(() => [window.__cs.local, ...(window.__couch?.seats ?? []).map((o) => o.seat.local)].map((l) => l?.pendingCount ?? 0)).catch(() => null);
    calm = pending && Math.max(...pending) < settleUnder ? calm + 1 : 0;
    if (calm < 2) await sleep(3000);
  }
  const settledS = Math.round((Date.now() - settleT0) / 1000);
  if (process.env.PERF_DEBUG) console.log(`${id}: settled after ${settledS} s (unacknowledged inputs ${JSON.stringify(pending)})`);
  await sleep(warm * 1000);
  const cdp = await ctx.newCDPSession(page);
  // Layouts and style recalculations (the HUDs' DOM writes show here), from the page's own metrics.
  await cdp.send('Performance.enable');
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  // PERF_FREEZES=1: materials frozen and thawed over the run (meshSelection.ts freezeStaticMaterials), by name: a
  // material that thaws and freezes again each round makes every mesh drawn with it work out its shader again.
  if (process.env.PERF_FREEZES === '1')
    await page.evaluate(() => {
      const any = window.__cs.view.scene.materials[0];
      let proto = Object.getPrototypeOf(any);
      while (proto && !Object.prototype.hasOwnProperty.call(proto, 'freeze')) proto = Object.getPrototypeOf(proto);
      const log = (window.__freezes = { freeze: {}, unfreeze: {} });
      for (const k of ['freeze', 'unfreeze']) {
        const was = proto[k];
        proto[k] = function (...args) {
          log[k][this.name] = (log[k][this.name] ?? 0) + 1;
          return was.apply(this, args);
        };
      }
    });
  const m0 = await metrics();
  // The garbage collector is traced over the same seconds as the frames.
  const gcRun = gc(cdp, SECONDS);
  // Per-camera accounting (cameraAccount.mjs, GPT audit T03): its source into the page.
  await page.evaluate(`window.__cameraAccount = ${cameraAccount.toString()}`);
  const stats = await page.evaluate(
    async ([seconds, names, animNames, cameraOrder, unassignedOn, propCells, mirrorOn]) => {
      const view = window.__cs.view;
      const scene = view.scene;
      const engine = scene.getEngine();
      const p = window.__perf;
      // Calls a frame of the GameView methods named in PERF_COUNT (wrapped on the instance for the measure only).
      const calls = Object.fromEntries(names.map((n) => [n, 0]));
      const undo = [];
      for (const n of names) {
        const f = view[n];
        if (typeof f !== 'function') continue;
        view[n] = function (...a) {
          calls[n]++;
          return f.apply(this, a);
        };
        undo.push(() => delete view[n]);
      }
      // PERF_COUNT_ANIM=setDormant,play,...: the same for CharacterAnimator methods (wrapped on its prototype; setDormant
      // counts only real changes): how often a frame, or a second, bodies fall asleep, wake and start clips.
      const animProto = (() => {
        for (const a of view.avatars?.values() ?? []) if (a.anim) return Object.getPrototypeOf(a.anim);
        return null;
      })();
      for (const n of animNames) {
        const f = animProto?.[n];
        if (typeof f !== 'function') continue;
        const k = `anim.${n}`;
        calls[k] = 0;
        animProto[n] = n === 'setDormant' ? function (on, ...a) { if (on !== this.dormant) calls[k]++; return f.call(this, on, ...a); } : function (...a) { calls[k]++; return f.apply(this, a); };
        undo.push(() => { animProto[n] = f; });
      }
      // PERF_PROPCELLS=1 (GPT audit R05): each merged prop square's level change (PropBatches.showLevels) and the index
      // lists it sets: how many repeat the mesh's current list exactly (an upload and submesh rebuild for nothing), their
      // bytes, and the time showLevels takes (with what Babylon does on the way).
      const cells = { calls: 0, ms: 0, maxMs: 0, sets: 0, same: 0, sameBytes: 0, changedBytes: 0, perCallMax: 0 };
      const pb = view.propBatches;
      const pbProto = propCells && pb ? Object.getPrototypeOf(pb) : null;
      let inShow = 0;
      if (pbProto?.showLevels) {
        const show = pbProto.showLevels;
        pbProto.showLevels = function (cell) {
          const t = performance.now();
          const sets0 = cells.sets;
          inShow++;
          try {
            return show.call(this, cell);
          } finally {
            inShow--;
            const d = performance.now() - t;
            cells.calls++;
            cells.ms += d;
            cells.maxMs = Math.max(cells.maxMs, d);
            cells.perCallMax = Math.max(cells.perCallMax, cells.sets - sets0);
          }
        };
        undo.push(() => delete pbProto.showLevels);
        const meshProto = (() => {
          for (const c of pb.cells?.values?.() ?? []) for (const m of c.meshes ?? []) if (m.mesh) return Object.getPrototypeOf(m.mesh);
          return null;
        })();
        const setIdx = meshProto?.setIndices;
        if (setIdx) {
          meshProto.setIndices = function (indices, ...a) {
            if (inShow) {
              cells.sets++;
              const cur = this.getIndices?.(false, true);
              let same = !!cur && cur.length === indices.length;
              if (same) for (let i = 0; i < indices.length; i++) if (cur[i] !== indices[i]) { same = false; break; }
              const bytes = indices.length * 4;
              if (same) (cells.same++, (cells.sameBytes += bytes));
              else cells.changedBytes += bytes;
            }
            return setIdx.call(this, indices, ...a);
          };
          undo.push(() => { meshProto.setIndices = setIdx; });
        }
      }
      let frameDraws = 0;
      const counter = engine._drawCalls;
      const add = counter?.addCount?.bind(counter);
      if (counter && add) counter.addCount = (n, f) => ((frameDraws += n), add(n, f));
      // Every draw and index of a frame owned once: shared targets, each camera's own targets, post-process quads and
      // main view, and anything unassigned (cameraAccount.mjs; T03). `frameDraws` is reset each frame below, so the
      // accountant reads a running total of its own.
      let allDraws = 0;
      const addAll = counter?.addCount;
      // PERF_UNASSIGNED=1: where the unassigned draws come from (the stack of each, counted).
      const unassignedStacks = new Map();
      let accountant = null;
      if (counter && addAll)
        counter.addCount = (n, f) => {
          allDraws += n;
          if (unassignedOn && accountant?.outside()) {
            const st = (new Error().stack ?? '').split('\n').slice(2, 12).map((l) => l.trim()).join(' < ');
            unassignedStacks.set(st, (unassignedStacks.get(st) ?? 0) + n);
          }
          return addAll(n, f);
        };
      // PERF_CAMERA_ORDER=reverse: the views drawn the other way round (T03: each view's own numbers mustn't change).
      if (cameraOrder === 'reverse' && scene.activeCameras?.length > 1) scene.activeCameras.reverse();
      accountant = window.__cameraAccount(scene, () => allDraws);
      // Per camera: draws, time, active meshes (and the seat's own first-person ones: layer bits above the default
      // mask), triangles. Shared: from the frame's render start to the first camera (animations, skinning, shadows
      // queued once).
      const OWN = 0xf0000000 | 0;
      const cams = new Map();
      let frameStart = 0;
      let lastEnd = 0;
      let shared = 0;
      let frames = 0;
      const cam = (c) => {
        let r = cams.get(c);
        if (!r) cams.set(c, (r = { name: c.name, frames: 0, draws: 0, ms: 0, active: 0, own: 0, tris: 0, targets: 0, targetMs: 0, targetDraws: 0, post: 0, t: 0, d: 0, tt: 0, td: 0 }));
        return r;
      };
      const obs = [
        [scene.onBeforeRenderObservable, () => ((frameStart = performance.now()), (lastEnd = 0), (frameDraws = 0), frames++)],
        [
          scene.onBeforeCameraRenderObservable,
          (c) => {
            const r = cam(c);
            r.t = performance.now();
            r.d = frameDraws;
            if (!lastEnd) shared += r.t - frameStart;
          },
        ],
        [
          scene.onBeforeRenderTargetsRenderObservable,
          () => {
            const r = scene.activeCamera && cam(scene.activeCamera);
            if (r) [r.tt, r.td] = [performance.now(), frameDraws];
          },
        ],
        [
          scene.onAfterRenderTargetsRenderObservable,
          () => {
            const r = scene.activeCamera && cam(scene.activeCamera);
            if (r?.tt) {
              r.targetMs += performance.now() - r.tt;
              r.targetDraws += frameDraws - r.td;
            }
          },
        ],
        [
          scene.onAfterCameraRenderObservable,
          (c) => {
            const r = cam(c);
            lastEnd = performance.now();
            r.frames++;
            r.ms += lastEnd - r.t;
            r.draws += frameDraws - r.d;
            const act = scene.getActiveMeshes();
            r.active += act.length;
            let own = 0;
            for (let i = 0; i < act.length; i++) if (act.data[i].layerMask & OWN) own++;
            r.own += own;
            r.tris += scene.getActiveIndices() / 3;
            r.post = (c._postProcesses ?? []).filter(Boolean).length;
          },
        ],
      ].map(([o, f]) => [o, o.add(f)]);
      // PERF_MIRROR=1 (docs/perf/2026-12-20-split-mirror.md): the water mirror's passes (High's still water: waterVisuals.ts
      // mirrorFor), how many a frame, the camera each was drawn for (the eye it mirrors), and its draws and time. Read only.
      const mirror = mirrorOn ? scene.customRenderTargets.find((t) => t.name === 'waterMirror') ?? null : null;
      const mir = { found: !!mirror, passes: 0, frames: 0, framesWith: 0, most: 0, draws: 0, ms: 0, eyes: {}, ratio: mirror ? mirror.getSize?.() : null, list: 0 };
      let mirFrame = -1;
      let mirThis = 0;
      let mirT = 0;
      let mirD = 0;
      // The scene depth maps too (High's water reads one: waterVisuals.ts sceneDepth), each pass and the camera it is drawn from.
      const depth = { maps: [], passes: 0, eyes: {} };
      if (mirrorOn) for (const [key, r] of Object.entries(scene._depthRenderer ?? {})) {
        const map = r.getDepthMap?.();
        if (!map) continue;
        depth.maps.push({ key, camera: map.activeCamera?.name ?? r._camera?.name ?? '(scene)', onlyActive: !!r.useOnlyInActiveCamera });
        obs.push([map.onBeforeRenderObservable, map.onBeforeRenderObservable.add(() => {
          depth.passes++;
          const eye = map.activeCamera?.name ?? scene.activeCamera?.name ?? '(none)';
          depth.eyes[eye] = (depth.eyes[eye] ?? 0) + 1;
        })]);
      }
      if (mirror) {
        obs.push([scene.onBeforeRenderObservable, scene.onBeforeRenderObservable.add(() => {
          mir.frames++;
          if (mirThis) mir.framesWith++;
          mirThis = 0;
        })]);
        obs.push([mirror.onBeforeRenderObservable, mirror.onBeforeRenderObservable.add(() => {
          [mirT, mirD] = [performance.now(), frameDraws];
          mirThis++;
          mir.most = Math.max(mir.most, mirThis);
          mir.passes++;
          const eye = scene.activeCamera?.name ?? '(none)';
          mir.eyes[eye] = (mir.eyes[eye] ?? 0) + 1;
          mir.list = mirror.renderList?.length ?? 0;
        })]);
        obs.push([mirror.onAfterRenderObservable, mirror.onAfterRenderObservable.add(() => {
          mir.ms += performance.now() - mirT;
          mir.draws += frameDraws - mirD;
        })]);
      }
      // Long tasks (over 50 ms) on the page's thread.
      let longTasks = 0;
      const lt = new PerformanceObserver((l) => (longTasks += l.getEntries().length));
      try {
        lt.observe({ entryTypes: ['longtask'] });
      } catch {}
      p.keep = 0;
      p.use('seats', true);
      p.reset();
      const heap0 = performance.memory?.usedJSHeapSize ?? 0;
      await new Promise((r) => setTimeout(r, seconds * 1000));
      const f = p.frames.slice();
      p.use('seats', false);
      lt.disconnect();
      for (const [o, h] of obs) o.remove(h);
      const account = accountant.result();
      accountant.stop();
      if (counter && add) counter.addCount = add;
      for (const u of undo) u();
      const st = window.__perfStats ? window.__perfStats(f) : null;
      const sysNames = ['avatars', 'anim', 'skin', 'fx', 'ragdoll', 'flames', 'hud', 'shadow', 'post', 'cull', 'hands'];
      const avg = (get) => f.reduce((a, x) => a + get(x), 0) / Math.max(1, f.length);
      const per = [...cams.values()].map((r) => {
        const n = Math.max(1, r.frames);
        // (`tris`: the camera's own main-view triangles, from the accountant; `legacyTris`: the old reading, the counter
        // at the camera's end, which runs on through the frame: kept apart, not summed. T03.)
        const a = account.cameras.find((x) => x.name === r.name);
        return { name: r.name, frames: r.frames, draws: r.draws / n, ms: r.ms / n, targetMs: r.targetMs / n, targetDraws: r.targetDraws / n, active: r.active / n, own: r.own / n, tris: a ? a.mainTris : 0, legacyTris: r.tris / n, mainDraws: a?.main ?? null, ownTargets: a?.targets ?? null, ownTargetTris: a?.targetTris ?? null, postDraws: a?.post ?? null, post: r.post };
      });
      return {
        frames: f.length,
        renders: frames,
        stats: st,
        sys: Object.fromEntries(sysNames.map((k, i) => [k, avg((x) => x.sys[i])])),
        // The probe's counts a frame (perfProbe COUNT: characters animated, skeletons skinned, …).
        counts: Object.fromEntries(Object.entries({ animated: 0, skinned: 1, ragdolls: 2 }).map(([k, i]) => [k, avg((x) => x.n?.[i] ?? 0)])),
        sim: avg((x) => x.sim),
        msg: avg((x) => x.msg),
        sharedMs: shared / Math.max(1, frames),
        cameras: per,
        // T03: the scene's shared targets (drawn before any camera), draws no pass owns, and the cameras' order(s).
        account: { sharedTargets: account.sharedTargets, sharedTargetTris: account.sharedTargetTris, unassigned: account.unassigned, unassignedWhere: account.unassignedWhere, unassignedStacks: [...unassignedStacks].sort((a, b) => b[1] - a[1]).slice(0, 4), drawsPerFrame: account.drawsPerFrame, orders: account.orders },
        propCells: propCells ? { ...cells, seconds, frames } : null,
        depth: mirrorOn ? { ...depth, perFrame: depth.passes / Math.max(1, frames) } : null,
        mirror: mirrorOn ? { ...mir, cameraOrder: (scene.activeCameras ?? []).map((c) => c.name), perFrame: mir.passes / Math.max(1, mir.frames), drawsPerPass: mir.draws / Math.max(1, mir.passes), msPerPass: mir.ms / Math.max(1, mir.passes) } : null,
        calls: Object.fromEntries(Object.entries(calls).map(([k, v]) => [k, v / Math.max(1, frames)])),
        callsPerS: Object.fromEntries(Object.entries(calls).map(([k, v]) => [k, v / seconds])),
        longTasks,
        heapGrowMB: ((performance.memory?.usedJSHeapSize ?? 0) - heap0) / 1048576,
        meshes: scene.meshes.length,
        materials: scene.materials.length,
        // How far apart the seats' cameras were at the end (m): near, far or fight as asked.
        seatGap: (([a, b]) => (a && b ? Math.round(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) * 10) / 10 : null))((view.seats ?? []).map((x) => x.camera.globalPosition)),
        players: window.__cs.view.avatars?.size ?? null,
        // The host's own count (its last stats message: match.combatants() by kind), not the avatars drawn.
        roster: (({ humans, bots } = window.__cs.serverStats?.() ?? {}) => ({ humans: humans ?? null, bots: bots ?? null }))(),
        governor: window.__governor ? { level: window.__governor.level, held: window.__governor.held, ups: window.__governor.ups } : null,
      };
    },
    [SECONDS, counted, (process.env.PERF_COUNT_ANIM ?? '').split(',').filter(Boolean), process.env.PERF_CAMERA_ORDER ?? '', process.env.PERF_UNASSIGNED === '1', process.env.PERF_PROPCELLS === '1', process.env.PERF_MIRROR === '1'],
  );
  const g = await gcRun;
  const m1 = await metrics();
  const perFrame = (k) => (m1[k] - m0[k]) / Math.max(1, stats.renders);
  stats.settledS = settledS;
  stats.pending = await page.evaluate(() => [window.__cs.local, ...(window.__couch?.seats ?? []).map((o) => o.seat.local)].map((l) => l?.pendingCount ?? 0)).catch(() => null);
  stats.dom = { layouts: perFrame('LayoutCount'), styles: perFrame('RecalcStyleCount'), layoutMs: perFrame('LayoutDuration') * 1000, styleMs: perFrame('RecalcStyleDuration') * 1000, nodes: m1.Nodes };
  // PERF_DOM=1: what the DOM node count is made of. CDP's `Nodes` counts every node the renderer still holds,
  // detached ones waiting for the collector included: here it is read against the nodes in the document (by the
  // body's child, or the nearest element with an id, that holds them), and again after a full collection.
  if (process.env.PERF_DOM === '1') {
    const census = () =>
      page.evaluate(() => {
        const by = new Map();
        const all = document.getElementsByTagName('*');
        for (const el of all) {
          let k = el;
          while (k.parentElement && k.parentElement !== document.body && !k.id) k = k.parentElement;
          const key = k === el && !el.id ? el.tagName.toLowerCase() : `${k.tagName.toLowerCase()}#${k.id || '?'}${k.className && typeof k.className === 'string' ? `.${k.className.split(' ')[0]}` : ''}`;
          by.set(key, (by.get(key) ?? 0) + 1);
        }
        // CDP's count takes in every node, text and comments too: counted the same way here.
        const w = document.createTreeWalker(document, NodeFilter.SHOW_ALL);
        let every = 1;
        while (w.nextNode()) every++;
        return { attached: every, elements: all.length, top: [...by].sort((a, b) => b[1] - a[1]).slice(0, 12) };
      });
    const c0 = await census();
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.collectGarbage');
    await sleep(500);
    const m2 = await metrics();
    const c1 = await census();
    stats.domCensus = { nodesBefore: m1.Nodes, nodesAfterGc: m2.Nodes, attached: c0.attached, attachedAfter: c1.attached, top: c0.top };
    console.log(`  DOM: CDP nodes ${m1.Nodes}, after a full collection ${m2.Nodes}; in the document ${c0.attached} (${c0.elements} elements; then ${c1.attached}); elements by holder: ${c0.top.map(([k, n]) => `${k} ${n}`).join(', ')}`);
  }
  if (process.env.PERF_FREEZES === '1') {
    const f = await page.evaluate(() => window.__freezes).catch(() => null);
    const line = (o) => { const e = Object.entries(o ?? {}).sort((a, b) => b[1] - a[1]); return `${e.reduce((a, [, n]) => a + n, 0)} (${e.length} materials; most: ${e.slice(0, 8).map(([k, n]) => `${k} ${n}`).join(', ')})`; };
    console.log(`  materials over ${SECONDS} s, ${stats.renders} frames: frozen ${line(f?.freeze)}; thawed ${line(f?.unfreeze)}`);
  }
  const allocs = process.env.PERF_ALLOC === '1' || process.env.PERF_ALLOC === 'survivors' ? await alloc(cdp, SECONDS, process.env.PERF_ALLOC_RAW) : null;
  // PERF_ALLOC=survivors: then a second profile over PERF_SURVIVE_S seconds (default 60) of only what outlived the
  // scavenges (promoted to the old space, which a full collection then has to clear), with the GC trace over the same
  // seconds: the old space's growth between full collections, by the function that allocated it.
  let survivors = null;
  if (process.env.PERF_ALLOC === 'survivors') {
    const s = Number(process.env.PERF_SURVIVE_S ?? 60);
    const [sv, sg] = await Promise.all([alloc(cdp, s, process.env.PERF_ALLOC_RAW, true), gc(cdp, s)]);
    survivors = { ...sv, gc: sg, seconds: s };
  }
  // PERF_CPU=1: a CPU profile of the page's thread over the same seconds (PERF_CPU_RAW=<prefix> keeps it): the top
  // functions by their own time, named through PERF_SOURCEMAPS when given.
  if (process.env.PERF_CPU === '1') {
    const c = await cpu(cdp, SECONDS, process.env.PERF_CPU_RAW);
    console.log(`  CPU (ms a second): garbage collector ${c.gcMsPerS.toFixed(1)}, idle ${c.idleMsPerS.toFixed(1)}; top by own time:`);
    for (const [k, v] of c.top.slice(0, 25)) console.log(`    ${v}  ${k}`);
  }
  await cdp.detach().catch(() => {});
  const r1 = (x) => (x === undefined || x === null ? '-' : (Math.round(x * 10) / 10).toString());
  const st = stats.stats ?? {};
  const draws = stats.cameras.reduce((a, c) => a + c.draws, 0);
  if (process.env.PERF_SHOTS) await page.screenshot({ path: `${process.env.PERF_SHOTS}/${id}-${GRAPHICS}-seats${SEATS}${QUERY ? `-${QUERY.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '')}` : ''}.png`, timeout: 180000 }).catch((e) => console.log(`  picture failed: ${e.message}`));
  const row = `| ${id} | ${GRAPHICS} | ${SEATS} | ${SEATS > 1 ? place : '-'} | ${govern} | ${stats.players} | ${r1(st.median)} | ${r1(st.p95)} | ${r1(st.p99)} | ${r1(st.low1)} | ${st.over50 ?? '-'} | ${r1(st.js)} | ${r1(st.render)} | ${r1(draws)} | ${stats.cameras.map((c) => r1(c.draws)).join(' + ')} | ${stats.cameras.map((c) => r1(c.active)).join(' + ')} | ${stats.cameras.map((c) => r1(c.tris / 1e6)).join(' + ')} M | ${r1(g.MinorGC?.msPerS ?? 0)} / ${r1(g.MajorGC?.msPerS ?? 0)} | ${stats.frames} |`;
  console.log(row, errors.length ? `errors: ${errors.slice(0, 3).join('; ')}` : '');
  console.log(`  per camera: ${stats.cameras.map((c) => `${c.name}: ${r1(c.ms)} ms (targets ${r1(c.targetMs)} ms, ${r1(c.targetDraws)} draws), ${r1(c.draws)} draws, ${r1(c.active)} active (own ${r1(c.own)}), ${c.post} post`).join(' | ')}; shared before the cameras ${r1(stats.sharedMs)} ms; seats ${stats.seatGap ?? '-'} m apart`);
  // T03 (cameraAccount.mjs): each view's own main draws and triangles, its own targets (shadow maps), its post quads;
  // the shared targets, the unassigned draws and the cameras' order. `legacy` is the old cumulative reading.
  if (stats.account) console.log(`  accounting: ${stats.cameras.map((c) => `${c.name}: main ${r1(c.mainDraws)} draws ${r1(c.tris / 1e6)} M tris, own targets ${r1(c.ownTargets)} draws ${r1((c.ownTargetTris ?? 0) / 1e6)} M, post ${r1(c.postDraws)} (legacy ${r1(c.legacyTris / 1e6)} M)`).join(' | ')}; shared targets ${r1(stats.account.sharedTargets)} draws ${r1(stats.account.sharedTargetTris / 1e6)} M; unassigned ${r1(stats.account.unassigned)} (before the cameras ${r1(stats.account.unassignedWhere?.before ?? 0)}, between ${r1(stats.account.unassignedWhere?.between ?? 0)}, after ${r1(stats.account.unassignedWhere?.after ?? 0)}); order ${Object.entries(stats.account.orders).map(([k, v]) => `${k} ×${v}`).join(', ')}`);
  if (stats.propCells) {
    const c = stats.propCells;
    console.log(`  prop squares (R05): showLevels ${c.calls} calls (${r1(c.calls / c.seconds)} a second, ${r1(c.calls / Math.max(1, c.frames))} a frame), ${r1(c.ms)} ms in all, longest ${r1(c.maxMs)} ms; index lists set ${c.sets} (most in one call ${c.perCallMax}), the same as before ${c.same} (${r1(c.sameBytes / 1024)} KB), changed ${c.sets - c.same} (${r1(c.changedBytes / 1024)} KB)`);
  }
  for (const [st, n] of stats.account?.unassignedStacks ?? []) console.log(`  unassigned draw (${n}): ${st}`);
  if (stats.depth) console.log(`  scene depth: ${stats.depth.maps.map((d) => `${d.key} for ${d.camera}${d.onlyActive ? ' (only while it is the active camera)' : ''}`).join(', ') || 'none'}; ${stats.depth.perFrame.toFixed(2)} passes a frame, drawn for ${Object.entries(stats.depth.eyes).map(([k, v]) => `${k} ×${v}`).join(', ') || '-'}`);
  if (stats.mirror) {
    const m = stats.mirror;
    console.log(m.found ? `  water mirror: ${m.perFrame.toFixed(2)} passes a frame (most ${m.most} in one frame; ${m.framesWith} of ${m.frames} frames drew it), ${m.drawsPerPass.toFixed(1)} draws and ${m.msPerPass.toFixed(2)} ms a pass, ${m.list} meshes in its list; drawn for ${Object.entries(m.eyes).map(([k, v]) => `${k} ×${v}`).join(', ')}; views in order ${m.cameraOrder.join(', ') || '(one camera)'}` : '  water mirror: none in this scene');
  }
  console.log(`  system ms a frame: ${Object.entries(stats.sys).map(([k, v]) => `${k} ${r1(v)}`).join(', ')}; sim ${r1(stats.sim)}, net in ${r1(stats.msg)}`);
  if (stats.counts) console.log(`  counts a frame: ${Object.entries(stats.counts).map(([k, v]) => `${k} ${r1(v)}`).join(', ')}`);
  console.log(`  roster (the host's count): ${stats.roster?.humans ?? '?'} humans, ${stats.roster?.bots ?? '?'} bots; avatars drawn ${stats.players}`);
  console.log(`  settled after ${stats.settledS} s; unacknowledged inputs at the end ${JSON.stringify(stats.pending)}`);
  console.log(`  DOM a frame: ${r1(stats.dom.layouts)} layouts (${r1(stats.dom.layoutMs)} ms), ${r1(stats.dom.styles)} style recalculations (${r1(stats.dom.styleMs)} ms), ${stats.dom.nodes} nodes`);
  console.log(`  calls a frame: ${JSON.stringify(stats.calls)} (a second: ${JSON.stringify(stats.callsPerS)}); long tasks ${stats.longTasks}; GC ${JSON.stringify(g)}; governor ${JSON.stringify(stats.governor)}`);
  // PERF_CENSUS=1 (docs/perf/2026-12-13-split-baseline.md, plan A step 1): what each camera's active-mesh walk goes
  // through, and what a grid of the still meshes would leave it. Per camera: the candidates (as the game's provider
  // gives them), the still ones (frozen world matrix) and the moving ones, the active (drawn) meshes, and the still
  // candidates in PERF_CENSUS_CELL-metre cells (default 32) whose box touches that camera's frustum. Averaged over
  // PERF_CENSUS_FRAMES frames (default 10), the views turning as in the measure.
  // PERF_FAMILIES=1: per camera, its drawn meshes by family (the name to its first digit or separator, as `env`,
  // `prop`, `map`, `meshy`, `pickupBatch`, `view`: what each kind of thing costs in a view), counted in submeshes (about a
  // main-pass draw each), averaged over PERF_CENSUS_FRAMES frames (default 10).
  if (process.env.PERF_FAMILIES === '1') {
    const fam = await page.evaluate(async (frames) => {
      const scene = window.__cs.view.scene;
      const per = new Map();
      let done = 0;
      await new Promise((resolve) => {
        const obs = scene.onAfterCameraRenderObservable.add((cam) => {
          const r = per.get(cam.name) ?? { n: 0, by: new Map() };
          r.n++;
          const act = scene.getActiveMeshes();
          for (let i = 0; i < act.length; i++) {
            const m = act.data[i];
            const k = (m.name || '(none)').split(/[0-9_.:/ ]/)[0] || m.name.slice(0, 12);
            r.by.set(k, (r.by.get(k) ?? 0) + (m.subMeshes?.length ?? 1));
          }
          per.set(cam.name, r);
          if (cam === scene.activeCameras?.[scene.activeCameras.length - 1] || !scene.activeCameras?.length) done++;
          if (done >= frames) {
            scene.onAfterCameraRenderObservable.remove(obs);
            resolve();
          }
        });
      });
      return [...per].map(([name, r]) => [name, [...r.by].map(([k, v]) => [k, Math.round((v / r.n) * 10) / 10]).sort((a, b) => b[1] - a[1]).slice(0, 14)]);
    }, Number(process.env.PERF_CENSUS_FRAMES ?? 10));
    for (const [name, rows] of fam) console.log(`  families, ${name}: ${rows.map(([k, v]) => `${k} ${v}`).join(', ')}`);
  }
  if (process.env.PERF_CENSUS === '1') {
    const census = await page.evaluate(
      async ([cellSize, frames]) => {
        const scene = window.__cs.view.scene;
        const sum = new Map();
        const movingByName = new Map();
        const cell = (x) => Math.floor(x / cellSize);
        let done = 0;
        await new Promise((resolve) => {
          const obs = scene.onAfterCameraRenderObservable.add((cam) => {
            // (The scene keeps the frustum of the camera just drawn; a camera fills its own only when asked.)
            const planes = scene.frustumPlanes ?? scene._frustumPlanes;
            if (!planes) return;
            const cands = scene.getActiveMeshCandidates();
            let still = 0;
            const cells = new Map();
            for (let i = 0; i < cands.length; i++) {
              const m = cands.data[i];
              if (!m.isWorldMatrixFrozen || m.alwaysSelectAsActiveMesh) continue;
              still++;
              const bb = m.getBoundingInfo().boundingBox;
              const c = bb.centerWorld;
              const k = `${cell(c.x)},${cell(c.z)}`;
              let e = cells.get(k);
              if (!e) cells.set(k, (e = { n: 0, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }));
              e.n++;
              const lo = bb.minimumWorld;
              const hi = bb.maximumWorld;
              e.min = [Math.min(e.min[0], lo.x), Math.min(e.min[1], lo.y), Math.min(e.min[2], lo.z)];
              e.max = [Math.max(e.max[0], hi.x), Math.max(e.max[1], hi.y), Math.max(e.max[2], hi.z)];
            }
            // A cell's box against the frustum: outside if wholly behind any plane (its farthest corner along the normal).
            let inView = 0;
            let cellsIn = 0;
            for (const e of cells.values()) {
              let outside = false;
              for (const p of planes) {
                const n = p.normal;
                const x = n.x >= 0 ? e.max[0] : e.min[0];
                const y = n.y >= 0 ? e.max[1] : e.min[1];
                const z = n.z >= 0 ? e.max[2] : e.min[2];
                if (n.x * x + n.y * y + n.z * z + p.d < 0) {
                  outside = true;
                  break;
                }
              }
              if (!outside) {
                inView += e.n;
                cellsIn++;
              }
            }
            // (The moving candidates by name, digits stripped: what the walk can't skip.)
            for (let i = 0; i < cands.length; i++) {
              const m = cands.data[i];
              if (m.isWorldMatrixFrozen && !m.alwaysSelectAsActiveMesh) continue;
              const k = (m.name || '(none)').replace(/[0-9]+/g, '#').slice(0, 32);
              movingByName.set(k, (movingByName.get(k) ?? 0) + 1);
            }
            const r = sum.get(cam) ?? { name: cam.name, n: 0, cands: 0, still: 0, active: 0, stillInCells: 0, cells: 0, cellsIn: 0 };
            r.n++;
            r.cands += cands.length;
            r.still += still;
            r.active += scene.getActiveMeshes().length;
            r.stillInCells += inView;
            r.cells += cells.size;
            r.cellsIn += cellsIn;
            sum.set(cam, r);
            if (cam === scene.activeCameras?.[scene.activeCameras.length - 1] || !scene.activeCameras?.length) done++;
            if (done >= frames) {
              scene.onAfterCameraRenderObservable.remove(obs);
              resolve();
            }
          });
        });
        const calls = [...sum.values()].reduce((a, r) => a + r.n, 0);
        const moving = [...movingByName].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => [k, Math.round(v / Math.max(1, calls))]);
        return { moving, cams: [...sum.values()].map((r) => {
          const k = (v) => Math.round(v / r.n);
          const cands = k(r.cands);
          const still = k(r.still);
          const walked = cands - still + k(r.stillInCells);
          return { name: r.name, candidates: cands, still, moving: cands - still, active: k(r.active), cells: k(r.cells), cellsInView: k(r.cellsIn), stillInView: k(r.stillInCells), walkedAfter: walked, walkCut: Math.round((1 - walked / Math.max(1, cands)) * 100) };
        }) };
      },
      [Number(process.env.PERF_CENSUS_CELL ?? 32), Number(process.env.PERF_CENSUS_FRAMES ?? 10)],
    );
    stats.census = census;
    console.log(`  census, moving candidates by name (a camera's walk): ${census.moving.map(([k, v]) => `${k} ${v}`).join(', ')}`);
    for (const c of census.cams) console.log(`  census ${c.name}: ${c.candidates} candidates (${c.still} still, ${c.moving} moving), ${c.active} active; still in view by ${process.env.PERF_CENSUS_CELL ?? 32} m cells: ${c.stillInView} (${c.cellsInView} of ${c.cells} cells); walk ${c.candidates} -> ${c.walkedAfter} (-${c.walkCut} %)`);
  }
  // PERF_STILLS=<s> (docs/perf/2026-12-13-split-baseline.md, "the still meshes nobody froze"): every switched-on mesh
  // whose world matrix is not frozen, its matrix read at the start and then every second for that many seconds; the
  // ones that never changed are listed by name (digits stripped) with their count.
  if (Number(process.env.PERF_STILLS ?? 0) > 0) {
    const stills = await page.evaluate(async (secs) => {
      const scene = window.__cs.view.scene;
      const first = new Map();
      const moved = new Set();
      const read = () => {
        for (const m of scene.meshes) {
          if (m.isWorldMatrixFrozen || !m.isEnabled()) continue;
          const a = m.getWorldMatrix().m;
          const before = first.get(m);
          if (!before) first.set(m, Float32Array.from(a));
          else if (!moved.has(m)) for (let i = 0; i < 16; i++) if (Math.abs(a[i] - before[i]) > 1e-5) { moved.add(m); break; }
        }
      };
      read();
      for (let t = 0; t < secs; t++) {
        await new Promise((r) => setTimeout(r, 1000));
        read();
      }
      const by = new Map();
      let n = 0;
      for (const m of first.keys()) {
        if (moved.has(m) || m.isDisposed()) continue;
        n++;
        const k = (m.name || '(none)').replace(/[0-9]+/g, '#').slice(0, 40);
        by.set(k, (by.get(k) ?? 0) + 1);
      }
      return { unfrozen: first.size, still: n, moved: moved.size, top: [...by].sort((a, b) => b[1] - a[1]).slice(0, 25) };
    }, Number(process.env.PERF_STILLS));
    stats.stills = stills;
    console.log(`  stills: ${stills.unfrozen} unfrozen meshes switched on, ${stills.moved} moved, ${stills.still} never did over ${process.env.PERF_STILLS} s:`);
    for (const [k, v] of stills.top) console.log(`    ${v}  ${k}`);
  }
  // PERF_BODIES=1 (docs/perf/2026-12-13-split-baseline.md, "characters"): per camera, the characters by distance from
  // it (bands: under 8 m, 8–18 m (LOD_DISTANCE), 18–40 m, past 40 m): how many are in view, each one's switched-on
  // meshes, its meshes drawn and their submeshes (a draw each in the main pass), how many of those are low-detail
  // (`_lod`) copies; and the held guns' meshes (`held_`) drawn. Averaged over PERF_BODIES_FRAMES frames (default 10).
  if (process.env.PERF_BODIES === '1') {
    const bodies = await page.evaluate(async (frames) => {
      const view = window.__cs.view;
      const scene = view.scene;
      const owner = new Map();
      const enabledPer = new Map();
      for (const [slot, a] of view.avatars ?? []) {
        if (!a.root) continue;
        const ms = a.root.getChildMeshes(false);
        enabledPer.set(slot, ms.filter((m) => m.isEnabled()).length);
        for (const m of ms) owner.set(m, slot);
      }
      const bands = [8, 18, 40, Infinity];
      const band = (d) => bands.findIndex((b) => d < b);
      const acc = new Map();
      let n = 0;
      await new Promise((resolve) => {
        const obs = scene.onAfterCameraRenderObservable.add((cam) => {
          const act = scene.getActiveMeshes();
          const per = new Map();
          let held = 0;
          let heldDraws = 0;
          for (let i = 0; i < act.length; i++) {
            const m = act.data[i];
            const slot = owner.get(m);
            if (slot === undefined) {
              if (/^held_/.test(m.name)) {
                held++;
                heldDraws += m.subMeshes?.length ?? 1;
              }
              continue;
            }
            const r = per.get(slot) ?? { meshes: 0, draws: 0, lod: 0 };
            r.meshes++;
            r.draws += m.subMeshes?.length ?? 1;
            if (/_lod/.test(m.name)) r.lod++;
            per.set(slot, r);
          }
          const eye = cam.globalPosition;
          const c = acc.get(cam) ?? { name: cam.name, frames: 0, held: 0, heldDraws: 0, outBodies: 0, outDraws: 0, bands: bands.map(() => ({ bodies: 0, enabled: 0, meshes: 0, draws: 0, lod: 0 })) };
          c.frames++;
          // Bodies drawn in this camera that lie outside its view (a 1.2 m sphere at the chest against its frustum):
          // their meshes skip Babylon's own test (alwaysSelectAsActiveMesh), so only the game's crowd rule keeps them out.
          const planes = scene.frustumPlanes ?? scene._frustumPlanes;
          for (const [slot, r] of per) {
            const p = view.avatars.get(slot)?.root?.position;
            if (!p || !planes) continue;
            let outside = false;
            for (const pl of planes) if (pl.normal.x * p.x + pl.normal.y * (p.y + 0.9) + pl.normal.z * p.z + pl.d < -1.2) outside = true;
            if (outside) {
              c.outBodies++;
              c.outDraws += r.draws;
            }
          }
          c.held += held;
          c.heldDraws += heldDraws;
          for (const [slot, r] of per) {
            const a = view.avatars.get(slot);
            const p = a?.root?.position;
            if (!p) continue;
            const b = c.bands[band(Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z))];
            b.bodies++;
            b.enabled += enabledPer.get(slot) ?? 0;
            b.meshes += r.meshes;
            b.draws += r.draws;
            b.lod += r.lod;
          }
          acc.set(cam, c);
          if (cam === scene.activeCameras?.[scene.activeCameras.length - 1] || !scene.activeCameras?.length) n++;
          if (n >= frames) {
            scene.onAfterCameraRenderObservable.remove(obs);
            resolve();
          }
        });
      });
      const r1 = (x) => Math.round(x * 10) / 10;
      return [...acc.values()].map((c) => ({
        name: c.name,
        held: r1(c.held / c.frames),
        heldDraws: r1(c.heldDraws / c.frames),
        outBodies: r1(c.outBodies / c.frames),
        outDraws: r1(c.outDraws / c.frames),
        bands: c.bands.map((b, i) => ({ upTo: bands[i], bodies: r1(b.bodies / c.frames), enabledEach: b.bodies ? r1(b.enabled / b.bodies) : 0, drawnEach: b.bodies ? r1(b.meshes / b.bodies) : 0, drawsEach: b.bodies ? r1(b.draws / b.bodies) : 0, lodShare: b.meshes ? Math.round((b.lod / b.meshes) * 100) : 0, draws: r1(b.draws / c.frames) })),
      }));
    }, Number(process.env.PERF_BODIES_FRAMES ?? 10));
    stats.bodies = bodies;
    for (const c of bodies) {
      console.log(`  bodies ${c.name}: held guns ${c.held} meshes, ${c.heldDraws} draws a frame; drawn though outside this camera's view: ${c.outBodies} bodies, ${c.outDraws} draws`);
      for (const b of c.bands) console.log(`    < ${b.upTo} m: ${b.bodies} bodies in view; each ${b.enabledEach} meshes on, ${b.drawnEach} drawn, ${b.drawsEach} draws (${b.lodShare} % low-detail); ${b.draws} draws a frame`);
    }
  }
  const allocLines = (a, label) => {
    console.log(`  ${label}: ${a.mbPerS} MB/s; by our functions (first of ours on the stack):`);
    for (const [k, v] of a.byOurFunction.slice(0, 20)) console.log(`    ${v} MB/s  ${k}`);
    console.log(`  ${label}, by the allocating function (and the first of ours it serves):`);
    for (const [k, parts] of a.topByOurs) console.log(`    ${a.top.find(([n]) => n === k)?.[1]} MB/s  ${k}  <=  ${parts.map(([o, v]) => `${o} ${v}`).join('; ')}`);
  };
  if (survivors) {
    allocLines(survivors, `survivors over ${survivors.seconds} s`);
    console.log(`  GC over the same seconds: ${JSON.stringify(survivors.gc)}`);
  }
  if (allocs) {
    allocLines(allocs, 'allocations');
  }
  if (process.env.PERF_JSON) appendFileSync(process.env.PERF_JSON, `${JSON.stringify({ map: id, graphics: GRAPHICS, seats: SEATS, place, govern, bots: BOTS, query: QUERY, ...stats, gc: g, domCensus: stats.domCensus ?? null, alloc: allocs ? { mbPerS: allocs.mbPerS, byOurFunction: allocs.byOurFunction.slice(0, 25), top: allocs.top.slice(0, 25) } : null, survivors: survivors ? { mbPerS: survivors.mbPerS, seconds: survivors.seconds, gc: survivors.gc, byOurFunction: survivors.byOurFunction.slice(0, 25), top: survivors.top.slice(0, 25) } : null })}\n`);
  rows.push(row);
}

const args = process.env.PERF_GPU ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
// PERF_JS_FLAGS: V8 flags for the page (e.g. `--max-semi-space-size=1`: a young generation small enough that scavenges
// come as often in wall time as on a fast machine's frames, so objects that live a fraction of a second survive them here too).
if (process.env.PERF_JS_FLAGS) args.push(`--js-flags=${process.env.PERF_JS_FLAGS}`);
// CHROMIUM (or PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH): the browser binary to launch instead of Playwright's own (as e2e/run.mjs).
const exe = process.env.CHROMIUM || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const browser = await chromium.launch(exe ? { args, executablePath: exe } : { args });
const rows = [];
for (const id of maps) {
  const [vw, vh] = (process.env.PERF_SIZE ?? '960x540').split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: Number(process.env.PERF_DSF ?? 1) });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
          // One map measured: the match replays when it ends (no vote that travels to another map and a fresh worker).
          localStorage.setItem('cs.mapVote', '0');
      localStorage.setItem('tiletrigger.frameCap', '0');
      localStorage.setItem('tiletrigger.renderScale', 'sharp');
    } catch {}
  }, GRAPHICS);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (STILL) {
    await measureStill(id, ctx, page, errors);
    await ctx.close();
    continue;
  }
  if (SEATS) {
    await measureSeats(id, ctx, page, errors);
    await ctx.close();
    continue;
  }
  await page.goto(`${CLIENT}/?offline=${id}&gamemode=${MODE}&bots=${BOTS}${QUERY}`);
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) {
    ok = await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 10000 }).then(() => true, () => false);
    if (!ok && process.env.PERF_DEBUG) console.log(`${id}: waiting (${await page.evaluate(() => `${window.__cs ? window.__cs.phase() : 'no session'}, ${window.__match?.combatants().length ?? 0} players`)})`);
  }
  if (!ok) {
    await page.screenshot({ path: `perf-${id}.png` }).catch(() => {});
    console.log(`${id}: match did not start ${errors.join('; ')}`);
    await ctx.close();
    continue;
  }
  const stats = await page.evaluate(async (seconds) => {
    const me = window.__match?.slots[window.__cs.slot];
    if (me) setInterval(() => (me.health = 100), 50);
    const scene = window.__cs.view.scene;
    const engine = scene.getEngine();
    // Let streaming props, textures and shaders settle.
    await new Promise((r) => setTimeout(r, 4000));
    let frames = 0;
    let draws = 0;
    let frameDraws = 0;
    const counter = engine._drawCalls;
    const add = counter?.addCount?.bind(counter);
    if (counter && add) counter.addCount = (n, f) => ((frameDraws += n), add(n, f));
    const samples = { draws: [], meshes: [], tris: [] };
    const before = scene.onBeforeRenderObservable.add(() => (frameDraws = 0));
    const after = scene.onAfterRenderObservable.add(() => {
      frames++;
      draws += frameDraws;
      samples.draws.push(frameDraws);
      samples.meshes.push(scene.getActiveMeshes().length);
      samples.tris.push(scene.getActiveIndices() / 3);
    });
    // Look around: a quarter turn a second.
    const t0 = performance.now();
    const spin = setInterval(() => {
      if (window.__cs.local?.state) window.__cs.input.yaw = ((performance.now() - t0) / 1000) * (Math.PI / 2);
    }, 16);
    await new Promise((r) => setTimeout(r, seconds * 1000));
    clearInterval(spin);
    scene.onBeforeRenderObservable.remove(before);
    scene.onAfterRenderObservable.remove(after);
    const avg = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
    // Where the triangles go: active meshes grouped by name (digits stripped), biggest first.
    const groups = new Map();
    const active = scene.getActiveMeshes();
    for (let i = 0; i < active.length; i++) {
      const m = active.data[i];
      const key = m.name.replace(/[0-9]+/g, '#').slice(0, 40);
      const tris = (m.getTotalIndices?.() ?? 0) / 3 * Math.max(1, m.thinInstanceCount || 0);
      const g = groups.get(key) ?? { n: 0, tris: 0 };
      g.n++;
      g.tris += tris;
      groups.set(key, g);
    }
    const top = [...groups].sort((a, b) => b[1].tris - a[1].tris).slice(0, 12).map(([k, g]) => `${k} x${g.n} ${(g.tris / 1000).toFixed(0)}k`);
    // Terrain plants (foliage.ts): meshes drawn, instances and triangles in view.
    const plants = { meshes: 0, instances: 0, tris: 0 };
    for (let i = 0; i < active.length; i++) {
      const m = active.data[i];
      if (!m.name.startsWith('foliage')) continue;
      const n = m.thinInstanceCount || 1;
      plants.meshes++;
      plants.instances += n;
      plants.tris += ((m.getTotalIndices?.() ?? 0) / 3) * n;
    }
    let casters = 0;
    for (const l of scene.lights) {
      const sm = l.getShadowGenerator?.()?.getShadowMap();
      const list = sm?.renderList ?? [];
      // What the shadow map really draws (a custom list filters it), else its whole list.
      casters += (sm?.getCustomRenderList ? sm.getCustomRenderList(0, list, list.length)?.length : undefined) ?? list.length;
    }
    const clustered = scene.lights.reduce((s, l) => s + (l.lights?.length ?? 0), 0);
    return {
      fps: frames / seconds,
      draws: avg(samples.draws),
      activeMeshes: avg(samples.meshes),
      triangles: avg(samples.tris),
      meshes: scene.meshes.length,
      lights: scene.lights.length,
      clustered,
      casters,
      materials: scene.materials.length,
      textures: scene.textures.length,
      bots: window.__match?.combatants().length ?? 0,
      top,
      plants,
      // The procedural environment renderer (?env=1): its copies, batches and levels of detail at the end.
      env: window.__cs.view.environment?.stats() ?? null,
    };
  }, SECONDS);
  const row = `| ${id} | ${GRAPHICS} | ${stats.bots} | ${stats.fps.toFixed(1)} | ${stats.draws.toFixed(0)} | ${stats.activeMeshes.toFixed(0)} / ${stats.meshes} | ${(stats.triangles / 1e6).toFixed(2)} M | ${stats.lights} (+${stats.clustered} clustered) | ${stats.casters} | ${stats.materials} | ${loadavg()[0].toFixed(1)} |`;
  console.log(row, errors.length ? `errors: ${errors.join('; ')}` : '');
  console.log(`  plants: ${stats.plants.meshes} draw calls, ${stats.plants.instances} instances, ${(stats.plants.tris / 1e6).toFixed(2)} M triangles in view`);
  if (stats.env) console.log(`  environment: ${stats.env.copies} copies, ${stats.env.drawnBatches} of ${stats.env.batches} batches drawn, per level ${stats.env.perLevel.join(' / ')}`);
  if (process.env.PERF_DEBUG) console.log(`  biggest: ${stats.top.join(' | ')}`);
  rows.push(row);
  await ctx.close();
}
if (SEATS) {
  console.log('\n| Map | Graphics | Seats | Seat 2 | Governor | Players | Median ms | p95 | p99 | 1 % low fps | Over 50 ms | JS ms | Render ms | Draws | Draws per camera | Active meshes per camera | Triangles per camera | GC ms/s (minor / full) | Frames |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) console.log(r);
  await browser.close();
  stop();
  process.exit(0);
}
if (STILL) {
  console.log('\n| Map | Graphics | View | Draw calls | Active / all meshes | Triangles drawn | Shadow casters | Materials | Settled |\n|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) console.log(r);
  await browser.close();
  stop();
  process.exit(0);
}
console.log('\n| Map | Graphics | Players | fps | Draw calls | Active / all meshes | Triangles drawn | Lights | Shadow casters | Materials | Load |\n|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(r);
await browser.close();
stop();
process.exit(0);
