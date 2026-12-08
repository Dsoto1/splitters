// What a splat costs to land, on any map (docs/perf/2026-12-07-big-battles.md, step 2): an offline match with no bots,
// then splats laid on the drawn world at fixed places (the ground under a grid of points round the middle of the map's
// drawn world, and the walls beside them, found by picking the drawn meshes), each landed whole (`Splats.land`, not optional, its
// wall drip included), Math.random seeded, so two builds lay the same splats. Prints the per-splat times (gathering
// the triangles, the decal, the material, the whole land) and what was built (triangles gathered, decal vertices).
// Things that move (pickups turning, your gun) take part too, so the counts differ a little from round to round.
//
//   node tools/perf/splat-cost.mjs            (after `pnpm build`; serves the build on SPLAT_PORT, default 4975, which must be free)
//   SPLAT_MAPS=st_johns,pantry_raid,frost_basin   SPLAT_ROUNDS=4 (the same splats laid again; the median of all but
//   the first, which also builds the grids the idle pass hadn't reached)   SPLAT_GRID=12 (points a side, 4 m apart)
//   SPLAT_DIST=dist (the build: two builds compare)   SPLAT_PROFILE=1 (a CPU profile of the later rounds' landing,
//   self time by function; an unminified build names them)   SPLAT_VERBOSE=1 (every round)   SPLAT_JSON=<file>
//   CHROMIUM=<path>
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.SPLAT_PORT ?? '4975';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAPS = (process.env.SPLAT_MAPS ?? 'st_johns,pantry_raid,frost_basin').split(',');
const ROUNDS = Number(process.env.SPLAT_ROUNDS ?? 4);
const GRID = Number(process.env.SPLAT_GRID ?? 12);
const DIST = process.env.SPLAT_DIST ?? 'dist';

// The port must be free: another page already served there would be measured instead of this build.
try {
  await fetch(CLIENT);
  console.error(`splat-cost: something already serves ${CLIENT}; set SPLAT_PORT to a free port`);
  process.exit(2);
} catch {}
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 150; i++) {
  try {
    if ((await fetch(CLIENT)).ok) break;
  } catch {}
  await sleep(200);
}

/** One round in the page: the places found, the splats landed, the stats' growth. */
function round({ grid }) {
  const v = window.__cs.view;
  const s = v.splats;
  // The drawn world (not the sky, the backdrop, characters or splats): where the splats go, found by picking it.
  const world = (m) => m.isEnabled() && m.isVisible && !m.infiniteDistance && !m.skeleton && !m.name.startsWith('backdrop_') && !m.name.startsWith('sky') && !m.name.startsWith('splat_');
  // Its middle: the median of its meshes' middles (a few huge or broken boxes don't move it), the same each run.
  const xs = [];
  const zs = [];
  let lo = Infinity;
  let hi = -Infinity;
  for (const m of v.scene.meshes) {
    if (!world(m)) continue;
    const b = m.getBoundingInfo().boundingBox;
    if (!Number.isFinite(b.centerWorld.x) || b.extendSizeWorld.x > 500 || b.extendSizeWorld.z > 500) continue;
    xs.push(b.centerWorld.x);
    zs.push(b.centerWorld.z);
    lo = Math.min(lo, b.minimumWorld.y);
    hi = Math.max(hi, b.maximumWorld.y);
  }
  const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const mid = { x: Math.round(med(xs)), z: Math.round(med(zs)) };
  const top = hi + 5;
  const Ray = v.scene.activeCamera.getForwardRay(1).constructor;
  const V3 = v.scene.activeCamera.position.constructor;
  const cast = (from, dir, length) => {
    const hit = v.scene.pickWithRay(new Ray(new V3(from.x, from.y, from.z), new V3(dir.x, dir.y, dir.z), length), world, false);
    if (!hit?.hit) return null;
    const n = hit.getNormal(true, true);
    return n ? { dist: hit.distance, normal: { x: n.x, y: n.y, z: n.z } } : null;
  };
  // A seeded Math.random (mulberry32) while the splats are laid: the same variants, turns and sizes each build.
  const random = Math.random;
  let seed = 12345;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const places = [];
  const half = ((grid - 1) * 4) / 2;
  for (let i = 0; i < grid; i++) {
    for (let j = 0; j < grid; j++) {
      const x = mid.x - half + i * 4;
      const z = mid.z - half + j * 4;
      const h = cast({ x, y: top, z }, { x: 0, y: -1, z: 0 }, top - lo + 10);
      if (!h) continue;
      const y = top - h.dist;
      places.push({ at: { x, y, z }, n: h.normal });
      // A wall beside the point (one way per point, turning), at chest height over what was hit.
      const a = ((i * grid + j) % 4) * (Math.PI / 2);
      const d = { x: Math.cos(a), y: 0, z: Math.sin(a) };
      const from = { x, y: y + 1.2, z };
      const w = cast(from, d, 8);
      if (w && Math.abs(w.normal.y) < 0.5) places.push({ at: { x: from.x + d.x * w.dist, y: from.y, z: from.z + d.z * w.dist }, n: w.normal });
    }
  }
  const before = { ...s.stats };
  const times = [];
  for (const p of places) {
    const t0 = performance.now();
    s.land('blood', p.at, p.n, 1.2);
    times.push(performance.now() - t0);
  }
  Math.random = random;
  let verts = 0;
  for (const m of v.scene.meshes) if (m.name.startsWith('splat_') && !m.isDisposed()) verts += m.getTotalVertices();
  const d = (k) => s.stats[k] - before[k];
  const out = { places: places.length, built: d('built'), triangles: d('triangles'), meshes: d('meshes'), looked: d('looked'), gatherMs: d('gatherMs'), decalMs: d('decalMs'), materialMs: d('materialMs'), ms: d('ms'), worst: times.length ? Math.max(...times) : 0, verts };
  s.clear();
  return out;
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const results = [];
const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const map of MAPS) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
  await page.goto(`${CLIENT}/?offline=${map}&gamemode=core.tdm&bots=0`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  // The idle grids (Splats.prepare, from 4 s after loading) and the world's late pieces settle first.
  await sleep(15000);
  const cdp = process.env.SPLAT_PROFILE ? await page.context().newCDPSession(page) : null;
  if (cdp) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
  }
  const rounds = [];
  const self = new Map();
  for (let r = 0; r < ROUNDS; r++) {
    if (cdp && r >= 1) await cdp.send('Profiler.start');
    rounds.push(await page.evaluate(round, { grid: GRID }));
    if (cdp && r >= 1) {
      const prof = (await cdp.send('Profiler.stop')).profile;
      const byId = new Map(prof.nodes.map((n) => [n.id, n]));
      for (let i = 0; i < prof.samples.length; i++) {
        const f = byId.get(prof.samples[i]).callFrame;
        if (f.functionName === '(idle)' || f.functionName === '(program)') continue;
        const k = `${f.functionName || '(anon)'}@${f.url.split('/').pop()}:${f.lineNumber}`;
        self.set(k, (self.get(k) ?? 0) + (prof.timeDeltas[i] ?? 0) / 1000);
      }
    }
    await sleep(1500);
  }
  const later = rounds.length > 1 ? rounds.slice(1) : rounds;
  const per = (k) => median(later.map((x) => x[k] / Math.max(1, x.places)));
  const row = { map, places: rounds[0].places, built: rounds[0].built, triangles: rounds[0].triangles, meshesWalked: rounds[0].meshes, looked: Math.round((rounds[0].looked ?? 0) / Math.max(1, rounds[0].places)), verts: rounds[0].verts, gatherMs: per('gatherMs'), decalMs: per('decalMs'), materialMs: per('materialMs'), landMs: per('ms'), worstMs: median(later.map((x) => x.worst)), firstLandMs: rounds[0].ms / Math.max(1, rounds[0].places) };
  results.push(row);
  console.log(`${map}: ${row.places} splats (${row.built} built, ${row.triangles} triangles gathered from ${row.meshesWalked} meshes, ${row.looked} meshes looked at a splat, ${row.verts} decal vertices) | a splat: gather ${row.gatherMs.toFixed(2)} + decal ${row.decalMs.toFixed(2)} + material ${row.materialMs.toFixed(2)} = land ${row.landMs.toFixed(2)} ms, worst ${row.worstMs.toFixed(1)} ms (first round ${row.firstLandMs.toFixed(2)} ms a splat)`);
  if (process.env.SPLAT_VERBOSE) for (const x of rounds) console.log(`  round: ${JSON.stringify(x)}`);
  if (cdp) console.log(`  profile (self ms, rounds 2-${ROUNDS}): ${[...self].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, ms]) => `${k} ${ms.toFixed(0)}`).join(' | ')}`);
  await page.close();
}
await browser.close();
if (process.env.SPLAT_JSON) writeFileSync(process.env.SPLAT_JSON, JSON.stringify(results, null, 2));
stop();
process.exit(0);
