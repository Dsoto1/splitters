// What the far backdrop costs (docs/perf/2026-12-09-backdrop.md): an offline match with no bots on a map, then from
// fixed viewpoints (the spawn's eye and a point high over the middle of the map, four ways round each) the counts that
// don't depend on the machine (the scene's meshes and the backdrop's share, the walk's candidates, the active meshes
// and the backdrop's share, draw calls) and the mesh walk itself timed in the page (Babylon's `_evaluateActiveMeshes`,
// WALKS times a view, the median), all with the scene held still inside one call (no frame drawn in between).
//
//   node tools/perf/backdrop-cost.mjs      (after `pnpm build`; serves BD_DIST on BD_PORT, default 4895, which must be free)
//   BD_MAPS=st_johns,norman_shores  BD_DIST=dist (a comma list: builds measured in turn, round by round)
//   BD_GRAPHICS=medium  BD_ROUNDS=3 (page loads a build)  BD_WARM=20 (s after the match starts)  BD_WALKS=40
//   BD_LIST=1 (what of the backdrop each view draws)  BD_QUERY=perfoff=…  BD_SIZE=640x360  BD_JSON=<file>  BD_CPU=2 (CDP CPU throttling)  CHROMIUM=<path>
//
// SwiftShader draws on the CPU here: compare counts and the walk, not frame times.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const BASE_PORT = Number(process.env.BD_PORT ?? 4895);
const MAPS = (process.env.BD_MAPS ?? 'st_johns').split(',');
const DISTS = (process.env.BD_DIST ?? 'dist').split(',');
const GRAPHICS = process.env.BD_GRAPHICS ?? 'medium';
const ROUNDS = Number(process.env.BD_ROUNDS ?? 3);
const WARM = Number(process.env.BD_WARM ?? 20);
const WALKS = Number(process.env.BD_WALKS ?? 40);
const QUERY = process.env.BD_QUERY ? `&${process.env.BD_QUERY}` : '';
const CPU = Number(process.env.BD_CPU ?? 1);
const [W, H] = (process.env.BD_SIZE ?? '640x360').split('x').map(Number);

const servers = [];
process.on('exit', () => {
  for (const s of servers) {
    try {
      process.kill(-s.pid);
    } catch {}
  }
});
process.on('SIGINT', () => process.exit(130));

const urls = [];
for (let i = 0; i < DISTS.length; i++) {
  const port = BASE_PORT + i;
  const url = `http://127.0.0.1:${port}`;
  if (await fetch(url).then(() => true, () => false)) {
    console.error(`backdrop-cost: something already serves ${url}; set BD_PORT to a free port`);
    process.exit(2);
  }
  servers.push(spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', DISTS[i], '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true }));
  for (let k = 0; k < 240 && !(await fetch(url).then((r) => r.ok, () => false)); k++) await sleep(250);
  urls.push(url);
}

/** In the page: every viewpoint's counts and walk times, the scene held still meanwhile. */
const measure = ([walks, list]) => {
  const v = window.__cs.view;
  const scene = v.scene;
  const engine = scene.getEngine();
  const cam = scene.activeCamera;
  const backdropOf = (m) => {
    for (let n = m; n; n = n.parent) if (n.name?.startsWith('backdrop_')) return true;
    return false;
  };
  // The map's extent from the level's own meshes.
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y1 = -Infinity;
  for (const m of scene.meshes) {
    if (!m.name.startsWith('map_') || !m.isEnabled() || !m.getTotalVertices()) continue;
    const b = m.getBoundingInfo().boundingBox;
    x0 = Math.min(x0, b.minimumWorld.x);
    x1 = Math.max(x1, b.maximumWorld.x);
    z0 = Math.min(z0, b.minimumWorld.z);
    z1 = Math.max(z1, b.maximumWorld.z);
    y1 = Math.max(y1, b.maximumWorld.y);
  }
  const eye = cam.globalPosition.clone();
  const spots = {
    spawn: { x: eye.x, y: eye.y, z: eye.z, pitch: 0 },
    high: { x: (x0 + x1) / 2, y: Math.min(y1, 120) + 15, z: (z0 + z1) / 2, pitch: -0.2 },
  };
  const counter = engine._drawCalls;
  const out = {};
  for (const [name, s] of Object.entries(spots)) {
    const views = [];
    for (let k = 0; k < 4; k++) {
      cam.position.set(s.x, s.y, s.z);
      cam.rotation.set(-s.pitch, (k * Math.PI) / 2, 0);
      // A few frames from here, so the levels of detail and batches settle; the last one's draws counted.
      for (let f = 0; f < 3; f++) {
        counter?.fetchNewFrame();
        scene.render();
      }
      counter?.addCount(0, true);
      const draws = counter?.current ?? 0;
      const act = scene.getActiveMeshes();
      let backdropActive = 0;
      // The backdrop's triangles drawn: an instance its own (its level's), a batch its copies', a merged mesh its index list.
      let backdropTris = 0;
      for (let i = 0; i < act.length; i++) {
        const m = act.data[i];
        if (!backdropOf(m)) continue;
        backdropActive++;
        if (/^backdrop_(sky|ground|ridge|far|belt_env)/.test(m.name)) continue;
        // (An instance draws its source's level of detail for its distance: null, culled at range.)
        const lod = m.isAnInstance ? m.getLOD(cam) : m;
        if (!lod) continue;
        backdropTris += ((m.thinInstanceCount || 1) * (lod.getTotalIndices?.() ?? 0)) / 3;
      }
      const candidates = scene.getActiveMeshCandidates().length;
      // The software GPU finishes the frames first (it draws on the same cores), and a few walks warm up.
      engine._gl?.finish?.();
      for (let w = 0; w < 10; w++) scene._evaluateActiveMeshes();
      const times = [];
      for (let w = 0; w < walks; w++) {
        const t0 = performance.now();
        scene._evaluateActiveMeshes();
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      // BD_LIST: what of the backdrop each view draws (an instance by its source mesh: one draw for all its instances).
      const drawn = {};
      if (list) {
        const meshes = scene.getActiveMeshes();
        for (let i = 0; i < meshes.length; i++) {
          const m = meshes.data[i];
          if (!backdropOf(m) && !(m.isAnInstance && backdropOf(m.sourceMesh))) {
            const src = m.isAnInstance ? null : m.instances?.length ? m : null;
            if (!src || !src.instances.some((x) => backdropOf(x) && x.isEnabled())) continue;
          }
          const k = (m.isAnInstance ? `instance of ${m.sourceMesh.name}` : m.name).replace(/[0-9]+/g, '#');
          drawn[k] = (drawn[k] ?? 0) + 1;
        }
      }
      views.push({ draws, active: act.length, backdropActive, backdropTris, candidates, walk: times[times.length >> 1], ...(list ? { drawn } : {}) });
    }
    out[name] = views;
  }
  const backdropMeshes = scene.meshes.filter(backdropOf);
  out.scene = {
    meshes: scene.meshes.length,
    enabled: scene.meshes.filter((m) => m.isEnabled()).length,
    backdrop: backdropMeshes.length,
    backdropEnabled: backdropMeshes.filter((m) => m.isEnabled()).length,
    backdropInstances: backdropMeshes.filter((m) => m.isAnInstance).length,
    backdropThin: backdropMeshes.reduce((a, m) => a + (m.thinInstanceCount || 0), 0),
  };
  return out;
};

async function once(browser, url, map) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
    } catch {}
  }, GRAPHICS);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${url}/?offline=${map}&gamemode=core.tdm&bots=0&test=1${QUERY}`);
  await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  await sleep(WARM * 1000);
  if (CPU > 1) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  }
  const r = await page.evaluate(measure, [WALKS, !!process.env.BD_LIST]);
  await ctx.close();
  return r;
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 0;
};
const sum = (views, k) => views.reduce((a, v) => a + v[k], 0);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const results = {};
for (const map of MAPS) {
  results[map] = DISTS.map(() => []);
  for (let r = 0; r < ROUNDS; r++) {
    for (let i = 0; i < DISTS.length; i++) {
      const x = await once(browser, urls[i], map).catch((e) => (console.log(`  ${map} ${DISTS[i]} failed: ${e.message}`), null));
      if (!x) continue;
      results[map][i].push(x);
      if (process.env.BD_LIST) for (const spot of ['spawn', 'high']) x[spot].forEach((v, k) => console.log(`  ${spot} ${k}: ${JSON.stringify(v.drawn)}`));
      console.log(`${map} ${DISTS[i]} round ${r + 1}: meshes ${x.scene.meshes} (backdrop ${x.scene.backdrop}, ${x.scene.backdropInstances} instances) | spawn draws ${sum(x.spawn, 'draws')} active ${sum(x.spawn, 'active')} (backdrop ${sum(x.spawn, 'backdropActive')}) cand ${sum(x.spawn, 'candidates')} walk ${sum(x.spawn, 'walk').toFixed(2)} | high draws ${sum(x.high, 'draws')} active ${sum(x.high, 'active')} (backdrop ${sum(x.high, 'backdropActive')}) cand ${sum(x.high, 'candidates')} walk ${sum(x.high, 'walk').toFixed(2)}`);
    }
  }
}
await browser.close();

console.log('\nMedians over rounds (each view-sum is over the 4 directions; walk in ms for one walk of each direction, summed):');
for (const map of MAPS) {
  for (let i = 0; i < DISTS.length; i++) {
    const rs = results[map][i];
    if (!rs.length) continue;
    const m = (f) => median(rs.map(f));
    console.log(`${map} ${DISTS[i]}: scene meshes ${m((x) => x.scene.meshes)}, enabled ${m((x) => x.scene.enabled)}, backdrop meshes ${m((x) => x.scene.backdrop)} (enabled ${m((x) => x.scene.backdropEnabled)}, instances ${m((x) => x.scene.backdropInstances)}, thin ${m((x) => x.scene.backdropThin)})`);
    for (const spot of ['spawn', 'high']) {
      console.log(`  ${spot}: backdrop props' triangles ${Math.round(m((x) => sum(x[spot], 'backdropTris')))}, draws ${m((x) => sum(x[spot], 'draws'))}, candidates ${m((x) => sum(x[spot], 'candidates'))}, active ${m((x) => sum(x[spot], 'active'))} (backdrop ${m((x) => sum(x[spot], 'backdropActive'))}), walk ${m((x) => sum(x[spot], 'walk')).toFixed(2)} ms`);
    }
  }
}
if (process.env.BD_JSON) writeFileSync(process.env.BD_JSON, JSON.stringify(results, null, 1));
process.exit(0);
