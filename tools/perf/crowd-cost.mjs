// A big match's cost by counts (Performance round 5, docs/perf/2026-12-03-perf-round5.md): an offline bot match on a map
// at a quality, the player kept alive and turning a quarter turn a second, then for CROWD_SECONDS the game's own frame
// split (mesh evaluation, shadow maps, characters) with the counts that don't depend on the machine: draw calls, active
// meshes, the shadow pass's casters (all, and the characters' share), characters in view, the scene's meshes, and the
// textures on the card by family at their real bytes (characters' maps by size).
//
//   node tools/perf/crowd-cost.mjs                     (after `pnpm build`; serves the build on CROWD_PORT, default 4891, which must be free)
//   CROWD_MAP=st_johns  CROWD_BOTS=58  CROWD_MODE=core.tdm  CROWD_GRAPHICS=high  CROWD_WARM=40 (s before measuring)
//   CROWD_SECONDS=30  CROWD_SIZE=640x360  CROWD_QUERY=perfoff=…  CROWD_RUNS=1 (runs, alternating CROWD_QUERY_B when set)
//   CROWD_QUERY_B=…  a second build's page query, measured in turn with the first (before / after on one build)
//   CROWD_SHOTS=<dir>  pictures at the end of each run (near, mid, far and the crowd: the camera put behind characters)
//   CROWD_CPU=1  also a CPU profile over the measured seconds: the top functions by self time (ms a second)
//   CROWD_JSON=<file>  the results;  CROWD_DIST=dist (the build);  CHROMIUM=<path>
//   (each run also prints the active meshes by root name and the peaks of the pieces drawn as thin instances:
//   smoke puffs, glass shards, casings; docs/perf/2026-12-08-fewer-meshes.md)
//   CROWD_FX=<n>  n smoke clouds round the player at the start and half-way, n nearest panes broken every 5 s
//      (the query needs `sim=main`: the match on the page, for its smoke)
//   CROWD_RAW=<prefix>  also the raw CPU profile (<prefix>-<run>.cpuprofile, for DevTools or inclusive times)
//   CROWD_GOVERN_AB=<s>  the frame governor's knobs measured in one match: its level held at 0 and at 1 by turns, <s>
//      seconds each (the first second of each turn left out) over CROWD_SECONDS, the split and the counts kept per level
//      (docs/perf/2026-12-07-big-battles.md); the page's query should hold a level (`govern=0`) so it starts still
//   CROWD_CENSUS=1  the scene's materials and textures by name at the start and end of the measured seconds
//   CROWD_STRIDE_AB=<s>  far effects at a lower rate measured in one match (big battles step 5): the governor held at
//      CROWD_STRIDE_LEVEL (default 1) throughout, the effects' stride off and on by turns of <s> seconds (`stride0` off,
//      `stride1` on), with the effects' own update time (ms a frame) and their steps taken and put off
//   CROWD_STRESS=<n>  a busier copy of the map, made here and served in place of its file (no maps/ file): its props
//      copied <n> times over, each copy a few metres off (docs/perf/2026-12-07-big-battles.md, the stress scene)
//
// SwiftShader draws on the CPU here: the render times are the CPU drawing pixels, so compare counts, and the script's
// own parts (mesh evaluation is script), not the frame rate.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.CROWD_PORT ?? '4891';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.CROWD_MAP ?? 'st_johns';
const BOTS = Number(process.env.CROWD_BOTS ?? 58);
const MODE = process.env.CROWD_MODE ?? 'core.tdm';
const GRAPHICS = process.env.CROWD_GRAPHICS ?? 'high';
const WARM = Number(process.env.CROWD_WARM ?? 40);
const SECONDS = Number(process.env.CROWD_SECONDS ?? 30);
const RUNS = Number(process.env.CROWD_RUNS ?? 1);
const QUERIES = [process.env.CROWD_QUERY ?? '', ...(process.env.CROWD_QUERY_B !== undefined ? [process.env.CROWD_QUERY_B] : [])];
const SHOTS = process.env.CROWD_SHOTS;
const DIST = process.env.CROWD_DIST ?? 'dist';
const STRESS = Number(process.env.CROWD_STRESS ?? 0);

/**
 * The stress scene: the map's own file with its props (and lights) copied STRESS times over, each copy moved 3-12 m
 * on the ground plane by a fixed sequence (the same map every run). A community map as busy as this is the case the
 * engine has to carry without anyone tuning it.
 */
function stressMap() {
  const map = JSON.parse(readFileSync(new URL(`../../maps/${MAP}.json`, import.meta.url), 'utf8'));
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const extra = [];
  const props = map.entities.filter((e) => e.kind === 'prop' || e.kind === 'light');
  for (let k = 0; k < STRESS; k++) {
    for (const e of props) {
      const a = rnd() * Math.PI * 2;
      const d = 3 + rnd() * 9;
      extra.push({ ...e, id: `${e.id}_stress${k}`, position: [e.position[0] + Math.cos(a) * d, e.position[1], e.position[2] + Math.sin(a) * d], yaw: (e.yaw ?? 0) + rnd() * 6.28 });
    }
  }
  map.entities = [...map.entities, ...extra];
  return { body: `export default ${JSON.stringify(map)};`, added: extra.length };
}

// The port must be free: another page already served there would be measured instead of this build.
try {
  await fetch(CLIENT);
  console.error(`crowd-cost: something already serves ${CLIENT}; set CROWD_PORT to a free port`);
  process.exit(2);
} catch {}
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));

async function waitForHttp(url) {
  for (let i = 0; i < 240; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await sleep(250);
  }
  throw new Error(`${url} did not come up`);
}

/** One sample of the counts, in the page. */
const sample = () => {
  const v = window.__cs.view;
  const scene = v.scene;
  const engine = scene.getEngine();
  const c = v.perfCounts();
  // The shadow pass's list this frame: characters' meshes are skinned.
  const gen = v.atmosphere?.shadows;
  const list = gen?.getShadowMap?.()?.renderList ?? [];
  const BPT = { 0x93b0: 1, 0x93d0: 1, 0x8e8c: 1, 0x8e8d: 1, 0x83f0: 0.5, 0x83f1: 0.5, 0x83f3: 1, 0x9274: 0.5, 0x9275: 0.5, 0x9278: 1, 0x9279: 1, 0x8d64: 0.5, 0x8c00: 0.5, 0x8c02: 0.5 };
  let charMB = 0;
  let allMB = 0;
  const charSizes = {};
  for (const t of engine.getLoadedTexturesCache()) {
    const texel = BPT[t.format] ?? (t.type === 1 ? 16 : t.type === 2 ? 8 : 4);
    const layers = t.isCube ? 6 : t.is3D || t.is2DArray ? Math.max(1, t.depth || 1) : 1;
    const bytes = t.width * t.height * texel * layers * (t.generateMipMaps ? 4 / 3 : 1);
    allMB += bytes / 1048576;
    if (/\/characters\//.test(t.url || '')) {
      charMB += bytes / 1048576;
      const k = Math.max(t.width, t.height);
      charSizes[k] = (charSizes[k] ?? 0) + 1;
    }
  }
  let skinnedActive = 0;
  for (const m of scene.getActiveMeshes().data.slice(0, scene.getActiveMeshes().length)) if (m.skeleton) skinnedActive++;
  const avatars = [...v.avatars.values()];
  // What a fight leaves alive (big battles, docs/perf/2026-12-07-big-battles.md).
  const fx = {
    vfx: v.vfx?.count ?? 0,
    effects: v.effects?.length ?? 0,
    lasting: v.lasting?.count ?? 0,
    splats: v.splats?.count ?? 0,
    debris: v.debrisBodies?.length ?? 0,
    corpses: v.corpses?.length ?? 0,
    ragdolls: avatars.filter((a) => a.ragdoll && !a.ragdoll.frozen).length,
    particles: scene.particleSystems?.length ?? 0,
    bits: (v.impacts?.sparks?.length ?? 0) + (v.impacts?.chips?.length ?? 0),
    splatsBuilt: v.splats?.stats?.built ?? 0,
    vfxMs: v.vfx?.updateMs ?? 0,
    vfxStepped: v.vfx?.stepped ?? 0,
    vfxSkipped: v.vfx?.skipped ?? 0,
  };
  // The small live meshes a fight leaves (docs/perf/2026-12-08-fewer-meshes.md): the active meshes by their root's
  // name (numbers taken out), and the pieces drawn as thin instances counted as the meshes they were.
  const byRoot = {};
  const act = scene.getActiveMeshes();
  for (let i = 0; i < act.length; i++) {
    let n = act.data[i];
    while (n.parent) n = n.parent;
    const k = (n.name ?? '?').replace(/[0-9]+/g, '#').slice(0, 24);
    byRoot[k] = (byRoot[k] ?? 0) + 1;
  }
  const named = (re) => scene.meshes.filter((m) => re.test(m.name) && m.isEnabled());
  const thin = (re) => named(re).reduce((a, m) => a + (m.thinInstanceCount || 0), 0);
  const pieces = {
    smokeMeshes: named(/^smoke\d+$|^zone_smoke$/).length,
    smokePuffs: named(/^smoke\d+$/).length + thin(/^zone_smoke$/),
    shardMeshes: named(/^glassShard$/).length,
    shards: named(/^glassShard$/).filter((m) => !m.thinInstanceCount).length + thin(/^glassShard$/),
    casingMeshes: named(/^casing$/).length,
    casings: named(/^casing$/).filter((m) => !m.thinInstanceCount).length + thin(/^casing$/),
  };
  return {
    byRoot,
    ...pieces,
    materials: scene.materials.length,
    lights: scene.lights.length,
    ...fx,
    draws: c.draws,
    active: c.meshes,
    casters: c.casters,
    characters: c.characters,
    sceneMeshes: scene.meshes.length,
    enabledMeshes: scene.meshes.filter((m) => m.isEnabled()).length,
    skinnedActive,
    shadowList: list.length,
    avatars: avatars.length,
    culled: avatars.filter((a) => a.culled).length,
    shadowless: v.atmosphere?.shadowless?.size ?? 0,
    texMB: allMB,
    charTexMB: charMB,
    charSizes,
    sharp: window.__charTextures?.() ?? null,
  };
};

async function run(browser, query, label) {
  const [vw, vh] = (process.env.CROWD_SIZE ?? '640x360').split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
      localStorage.setItem('tiletrigger.frameCap', '0');
    } catch {}
  }, GRAPHICS);
  if (STRESS) {
    const { body, added } = stressMap();
    console.log(`  stress: ${MAP} with ${added} more props and lights`);
    await ctx.route(new RegExp(`/assets/${MAP}-[^/]+\\.js$`), (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body }));
  }
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=${MODE}&bots=${BOTS}${query ? `&${query}` : ''}`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  await page.evaluate(() => {
    const me = window.__match?.slots[window.__cs.slot];
    if (me) setInterval(() => (me.health = 100), 50);
    const t0 = performance.now();
    setInterval(() => {
      if (window.__cs.local?.state) window.__cs.input.yaw = ((performance.now() - t0) / 1000) * (Math.PI / 2);
    }, 16);
  });
  await sleep(WARM * 1000);
  await page.evaluate(() => {
    const p = window.__perf;
    p.keep = 0;
    p.use('profile', true);
    p.reset();
  });
  const cdp = process.env.CROWD_CPU ? await ctx.newCDPSession(page) : null;
  if (cdp) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
    await cdp.send('Profiler.start');
  }
  // CROWD_CENSUS=1: what the scene holds by name (digits folded), so what a fight makes and keeps can be named.
  const census = () =>
    page.evaluate(() => {
      const scene = window.__cs.view.scene;
      const tally = (list) => {
        const m = {};
        for (const x of list) {
          const k = String(x.name ?? x.constructor?.name ?? '?').replace(/[0-9]+/g, '#').slice(0, 40);
          m[k] = (m[k] ?? 0) + 1;
        }
        return m;
      };
      const st = window.__cs.view.splats?.stats ?? {};
      return { materials: tally(scene.materials), textures: tally(scene.textures), geometries: scene.geometries.length, meshes: scene.meshes.length, splats: { built: st.built ?? 0, waited: st.waited ?? 0, ms: st.ms ?? 0, maxMs: st.maxMs ?? 0 } };
    });
  const census0 = process.env.CROWD_CENSUS ? await census() : null;
  // A fight's pieces on cue (CROWD_FX=<n>; needs `sim=main` in the query): n smoke clouds round the player now and
  // half-way through, and n of the nearest panes shattered every 5 s.
  const FX = Number(process.env.CROWD_FX ?? 0);
  const fxTimers = [];
  if (FX) {
    const clouds = () =>
      page.evaluate((n) => {
        const m = window.__match;
        const me = m?.slots[window.__cs.slot];
        if (!me) return 0;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const d = 7 + (i % 3) * 5;
          m.spawnZone({ kind: 'smoke', radius: 5, seconds: 18 }, { x: me.move.pos.x + Math.cos(a) * d, y: me.move.pos.y + 0.5, z: me.move.pos.z + Math.sin(a) * d }, window.__cs.slot, 'smoke');
        }
        return n;
      }, FX);
    const panes = () =>
      page.evaluate((n) => {
        const v = window.__cs.view;
        const eye = v.scene.activeCamera.globalPosition;
        const all = [...v.scenario.glass.byIndex.values()].map((p) => ({ p, d: Math.hypot(p.box.center.x - eye.x, p.box.center.z - eye.z) })).sort((a, b) => a.d - b.d);
        for (const { p } of all.slice(0, n)) v.glassShards(p.box, p.tint ?? '#d4eef2');
        return Math.min(n, all.length);
      }, FX);
    console.log(`  fx: ${await clouds()} clouds, ${await panes()} panes`);
    fxTimers.push(setTimeout(() => clouds().catch(() => {}), (SECONDS * 1000) / 2));
    for (let t = 5; t < SECONDS; t += 5) fxTimers.push(setTimeout(() => panes().catch(() => {}), t * 1000));
  }
  const samples = [];
  const STRIDE = Number(process.env.CROWD_STRIDE_AB ?? 0);
  const STRIDE_LEVEL = Number(process.env.CROWD_STRIDE_LEVEL ?? 1);
  const AB = STRIDE || Number(process.env.CROWD_GOVERN_AB ?? 0);
  const ab = AB ? { 0: { frames: [], samples: [] }, 1: { frames: [], samples: [] } } : null;
  const end = Date.now() + SECONDS * 1000;
  for (let turn = 0; Date.now() < end; turn++) {
    if (!ab) {
      samples.push(await page.evaluate(sample));
      await sleep(500);
      continue;
    }
    // One turn: the level held, a second to settle, then its frames and samples kept apart.
    const level = turn % 2;
    await page.evaluate(
      ([l, stride, sl]) => {
        const held = stride ? sl : l;
        window.__governor.held = held;
        window.__governor.level = window.__governor.target = held;
        if (stride && window.__cs.view.vfx) window.__cs.view.vfx.stride = l === 1;
      },
      [level, STRIDE, STRIDE_LEVEL],
    );
    await sleep(1000);
    const vfx0 = await page.evaluate(() => ({ ms: window.__cs.view.vfx?.updateMs ?? 0, st: window.__cs.view.vfx?.stepped ?? 0, sk: window.__cs.view.vfx?.skipped ?? 0, n: window.__perf.frames.length }));
    const built0 = await page.evaluate(() => window.__cs.view.splats?.stats?.built ?? 0);
    await page.evaluate(() => window.__perf.reset());
    const turnEnd = Date.now() + (AB - 1) * 1000;
    while (Date.now() < turnEnd) {
      const x = await page.evaluate(sample);
      ab[level].samples.push(x);
      samples.push(x);
      await sleep(500);
    }
    const f = await page.evaluate(() => window.__perf.frames.slice());
    const built = (await page.evaluate(() => window.__cs.view.splats?.stats?.built ?? 0)) - built0;
    ab[level].frames.push(...f);
    ab[level].built = (ab[level].built ?? 0) + built;
    ab[level].seconds = (ab[level].seconds ?? 0) + (AB - 1);
    const vfx1 = await page.evaluate(() => ({ ms: window.__cs.view.vfx?.updateMs ?? 0, st: window.__cs.view.vfx?.stepped ?? 0, sk: window.__cs.view.vfx?.skipped ?? 0 }));
    ab[level].vfxMs = (ab[level].vfxMs ?? 0) + vfx1.ms - vfx0.ms;
    ab[level].vfxStepped = (ab[level].vfxStepped ?? 0) + vfx1.st - vfx0.st;
    ab[level].vfxSkipped = (ab[level].vfxSkipped ?? 0) + vfx1.sk - vfx0.sk;
  }
  if (census0) {
    const c1 = await census();
    console.log(`census (${label}): materials ${Object.values(census0.materials).reduce((a, b) => a + b, 0)} -> ${Object.values(c1.materials).reduce((a, b) => a + b, 0)}, textures ${Object.values(census0.textures).reduce((a, b) => a + b, 0)} -> ${Object.values(c1.textures).reduce((a, b) => a + b, 0)}, geometries ${census0.geometries} -> ${c1.geometries}, meshes ${census0.meshes} -> ${c1.meshes}`);
    const sb = c1.splats.built - census0.splats.built;
    console.log(`  splats: ${sb} built (${((c1.splats.ms - census0.splats.ms) / Math.max(1, sb)).toFixed(2)} ms each, the longest so far ${c1.splats.maxMs.toFixed(1)} ms), ${c1.splats.waited - census0.splats.waited} waited for a later frame`);
    for (const kind of ['materials', 'textures']) {
      const keys = new Set([...Object.keys(census0[kind]), ...Object.keys(c1[kind])]);
      const rows = [...keys].map((k) => [k, census0[kind][k] ?? 0, c1[kind][k] ?? 0]).sort((a, b) => b[2] - a[2]).slice(0, 25);
      console.log(`  ${kind} by name (start -> end of the measured seconds):`);
      for (const [k, a, b] of rows) console.log(`    ${String(b).padStart(5)} (${b - a >= 0 ? '+' : ''}${b - a})  ${k}`);
    }
  }
  for (const t of fxTimers) clearTimeout(t);
  let cpu = null;
  if (cdp) {
    const { profile } = await cdp.send('Profiler.stop');
    if (process.env.CROWD_RAW) writeFileSync(`${process.env.CROWD_RAW}-${label}.cpuprofile`, JSON.stringify(profile));
    const dt = new Map();
    for (let i = 0; i < profile.samples.length; i++) dt.set(profile.samples[i], (dt.get(profile.samples[i]) ?? 0) + (profile.timeDeltas[i] ?? 0));
    const self = new Map();
    let total = 0;
    for (const n of profile.nodes) {
      const t = (dt.get(n.id) ?? 0) / 1000;
      total += t;
      const cf = n.callFrame;
      const k = `${cf.functionName || '(anonymous)'} ${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`;
      self.set(k, (self.get(k) ?? 0) + t);
    }
    const perS = (t) => Math.round((t / (total / 1000)) * 10) / 10;
    cpu = [...self].filter(([k]) => !k.startsWith('(idle)')).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, t]) => [k, perS(t)]);
    // Who calls the top few (their self time by the calling chain, three callers up).
    const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    const parent = new Map();
    for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
    const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${(n.callFrame.url || '').split('/').pop()}:${n.callFrame.lineNumber + 1}`;
    const callers = {};
    for (const [top] of cpu.slice(1, 9)) {
      const m = new Map();
      for (const n of profile.nodes) {
        if (name(n) !== top) continue;
        const chain = [];
        for (let p = parent.get(n.id), i = 0; p !== undefined && i < 4; p = parent.get(p), i++) chain.push(name(byId.get(p)));
        const k = chain.join(' < ');
        m.set(k, (m.get(k) ?? 0) + (dt.get(n.id) ?? 0) / 1000);
      }
      callers[top] = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, t]) => [k, perS(t)]);
    }
    cpu = { top: cpu, callers };
  }
  const split = await page.evaluate(() => {
    const p = window.__perf;
    const f = p.frames.slice();
    p.use('profile', false);
    const avg = (get) => f.reduce((a, x) => a + get(x), 0) / Math.max(1, f.length);
    const sys = ['avatars', 'anim', 'skin', 'fx', 'ragdoll', 'flames', 'hud', 'shadow', 'post', 'cull', 'hands'];
    const p95 = (get) => f.map(get).sort((a, b) => a - b)[Math.floor(f.length * 0.95)] ?? 0;
    return { frames: f.length, frameMs: avg((x) => x.dt), js: avg((x) => x.js), jsP95: p95((x) => x.js), render: avg((x) => x.render), sim: avg((x) => x.sim), msg: avg((x) => x.msg), fxP95: p95((x) => x.sys[3] ?? 0), sys: Object.fromEntries(sys.map((k, i) => [k, avg((x) => x.sys[i] ?? 0)])) };
  });
  const mean = (k) => samples.reduce((a, s) => a + s[k], 0) / Math.max(1, samples.length);
  const keys = ['smokeMeshes', 'smokePuffs', 'shardMeshes', 'shards', 'casingMeshes', 'casings', 'materials', 'lights', 'bits', 'vfx', 'effects', 'lasting', 'splats', 'debris', 'corpses', 'ragdolls', 'particles', 'draws', 'active', 'casters', 'characters', 'sceneMeshes', 'enabledMeshes', 'skinnedActive', 'shadowList', 'avatars', 'culled', 'shadowless', 'texMB', 'charTexMB'];
  const govern = ab
    ? Object.fromEntries(
        [0, 1].map((l) => {
          const f = ab[l].frames;
          const avg = (get) => f.reduce((a, x) => a + get(x), 0) / Math.max(1, f.length);
          const names = ['avatars', 'anim', 'skin', 'fx', 'ragdoll', 'flames', 'hud', 'shadow', 'post', 'cull', 'hands'];
          const sm = (k) => ab[l].samples.reduce((a, x) => a + x[k], 0) / Math.max(1, ab[l].samples.length);
          return [
            `${STRIDE ? 'stride' : 'level'}${l}`,
            {
              frames: f.length,
              js: avg((x) => x.js),
              render: avg((x) => x.render),
              sys: Object.fromEntries(names.map((k, i) => [k, avg((x) => x.sys[i] ?? 0)])),
              animatedPerFrame: avg((x) => x.n[0] ?? 0),
              splatsPerS: ab[l].built / Math.max(1, ab[l].seconds),
              // The effects' own update (ms a frame, counted from the effects' clock: frames of the measured spans) and
              // the effect steps taken and put off a frame.
              vfxMsPerFrame: (ab[l].vfxMs ?? 0) / Math.max(1, f.length),
              vfxSteppedPerFrame: (ab[l].vfxStepped ?? 0) / Math.max(1, f.length),
              vfxSkippedPerFrame: (ab[l].vfxSkipped ?? 0) / Math.max(1, f.length),
              ...Object.fromEntries(['casters', 'characters', 'vfx', 'bits', 'splats', 'debris', 'corpses', 'draws'].map((k) => [k, sm(k)])),
            },
          ];
        }),
      )
    : null;
  // The active meshes by root, averaged over the samples (the largest 16).
  const roots = {};
  for (const x of samples) for (const [k, v] of Object.entries(x.byRoot)) roots[k] = (roots[k] ?? 0) + v / samples.length;
  const activeByRoot = Object.fromEntries(Object.entries(roots).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, v]) => [k, Math.round(v * 10) / 10]));
  const peak = Object.fromEntries(['smokeMeshes', 'smokePuffs', 'shardMeshes', 'shards', 'casingMeshes', 'casings', 'active', 'enabledMeshes'].map((k) => [k, Math.max(0, ...samples.map((x) => x[k]))]));
  const out = { label, query, activeByRoot, peak, samples: samples.length, split, cpu, govern, mean: Object.fromEntries(keys.map((k) => [k, Math.round(mean(k) * 10) / 10])), last: samples[samples.length - 1] };
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await shots(page, `${SHOTS}/${label}`);
  }
  await ctx.close();
  return out;
}

/** Pictures: the camera behind the nearest character at near, mid and far distances, and over the crowd. */
async function shots(page, prefix) {
  for (const [name, dist] of [
    ['near', 2.2],
    ['mid', 9],
    ['far', 28],
  ]) {
    const ok = await page.evaluate((d) => {
      const v = window.__cs.view;
      const cam = v.scene.activeCamera;
      const eye = cam.globalPosition;
      let best = null;
      for (const a of v.avatars.values()) {
        if (a.hiddenSelf || !a.anim || !a.wasAlive) continue;
        const dd = Math.hypot(a.root.position.x - eye.x, a.root.position.z - eye.z);
        if (!best || dd < best.dd) best = { a, dd };
      }
      if (!best) return false;
      window.__shotTarget = best.a.root.position.clone();
      return true;
    }, dist);
    if (!ok) continue;
    await page.evaluate((d) => {
      const v = window.__cs.view;
      const t = window.__shotTarget;
      // Look at the character from `d` m away (an arc round it), through the game's own camera.
      const cam = v.scene.activeCamera;
      v.scene.onBeforeCameraRenderObservable.clear?.();
      window.__shotHold = { x: t.x - d, y: t.y + 1.4, z: t.z, tx: t.x, ty: t.y + 1.0, tz: t.z };
      cam.position.set(window.__shotHold.x, window.__shotHold.y, window.__shotHold.z);
    }, dist);
    await sleep(1500);
    await page.screenshot({ path: `${prefix}-${name}.png`, timeout: 300000 });
  }
  await page.screenshot({ path: `${prefix}-crowd.png`, timeout: 300000 });
}

await waitForHttp(CLIENT);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const results = [];
for (let r = 0; r < RUNS; r++) {
  for (const [i, q] of QUERIES.entries()) {
    const label = `${QUERIES.length > 1 ? (i ? 'B' : 'A') : 'run'}${r + 1}`;
    const res = await run(browser, q, label);
    results.push(res);
    const s = res.split.sys;
    console.log(`${label} ${q || '(default)'}: frame ${res.split.frameMs.toFixed(1)} ms; js ${res.split.js.toFixed(1)} (p95 ${res.split.jsP95.toFixed(1)}), render ${res.split.render.toFixed(1)}, fx ${s.fx.toFixed(2)} (p95 ${res.split.fxP95.toFixed(2)}), ragdoll ${s.ragdoll.toFixed(2)}, hud ${s.hud.toFixed(2)}, post ${s.post.toFixed(2)}; cull ${s.cull.toFixed(2)}, shadow ${s.shadow.toFixed(2)}, chars ${(s.avatars + s.anim + s.skin).toFixed(2)} (avatars ${s.avatars.toFixed(2)}, anim ${s.anim.toFixed(2)}, skin ${s.skin.toFixed(2)})`);
    if (res.govern) for (const [k, g] of Object.entries(res.govern)) console.log(`   ${k}: ${g.frames} frames; js ${g.js.toFixed(1)}, render ${g.render.toFixed(1)}; ${Object.entries(g.sys).map(([n, v]) => `${n} ${v.toFixed(2)}`).join(', ')}; animated/frame ${g.animatedPerFrame.toFixed(1)}, splats/s ${g.splatsPerS.toFixed(2)}, casters ${g.casters.toFixed(1)}, chars in view ${g.characters.toFixed(1)}, vfx ${g.vfx.toFixed(1)} (update ${g.vfxMsPerFrame.toFixed(2)} ms/frame, steps ${g.vfxSteppedPerFrame.toFixed(1)} taken ${g.vfxSkippedPerFrame.toFixed(1)} put off a frame), bits ${g.bits.toFixed(1)}, draws ${g.draws.toFixed(0)}`);
    console.log(`   cull (mesh evaluation) ${s.cull.toFixed(2)} ms; peak ${JSON.stringify(res.peak)}`);
    console.log(`   active by root: ${JSON.stringify(res.activeByRoot)}`);
    console.log(`   ${Object.entries(res.mean).map(([k, v]) => `${k} ${v}`).join(', ')}; char sizes ${JSON.stringify(res.last.charSizes)}; sharp ${JSON.stringify(res.last.sharp)}`);
  }
}
await browser.close();
if (process.env.CROWD_JSON) writeFileSync(process.env.CROWD_JSON, JSON.stringify(results, null, 1));
stop();
process.exit(0);
