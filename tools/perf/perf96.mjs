// 96-player frame budget: plays a map offline with 96 players in headless Chromium and
// splits each rendered frame into simulation (on the page's thread), message handling,
// the game frame's JS, scene.render and the rest, for two scenarios: bots spread over the
// map as they play, and every player teleported into one 40 m square mid-fight.
// Per tick it also reports bot thinking, player movement (physics) and the rest (simProfile).
// Usage: pnpm build && node tools/perf/perf96.mjs [map ...]
//   PERF_GRAPHICS=medium,low (each is measured), PERF_SIM=worker|main (where the offline
//   match runs; default: the game's own choice), PERF_SECONDS=8 per scenario, PERF_PORT=4296,
//   PERF_GPU=1 (the machine's GPU instead of SwiftShader), PERF_JSON=file (raw results),
//   PERF_DIST=dir (serve that build instead of packages/client/dist), PERF_MAX_SPREAD_DRAWS=n (exit 1 when a spread
//   frame averages more draw calls than n), PERF_MAX_DRAWS=n (exit 1 when a
//   clumped frame averages more draw calls than n: a budget check for render changes),
//   PERF_STALL_S=300 (a page that doesn't answer for this long ends that map's run, reported as stalled),
//   PERF_MAX_CASTERS=n (exit 1 when a clumped frame averages more shadow casters than n), PERF_MAX_FX_MS=n
//   (exit 1 when starting an effect takes longer: an explosion, a hit, a muzzle flash of each kind, each
//   built while the match loads rather than mid-fight). Effects in the shadow pass always fail a budget run.
//   PERF_BOTS=96 (players in the match), PERF_SCENARIOS=spread,clump (add `mass`: a mass casualty, one blast
//   killing PERF_MASS_KILLS=20 bots 12 m in front of the camera; its frames are timed for 4 s after),
//   PERF_MAX_MASS_MS=n (exit 1 when a frame's ragdoll work after the blast takes longer: starting the bodies, the
//   effects physics and posing the ragdolls, timed in the page; CPU rendering doesn't inflate it),
//   PERF_MAX_MASS_DRAWS=n (exit 1 when frames after the blast average more draws), PERF_MAX_MASS_BODIES=n
//   (exit 1 when more ragdoll bodies are awake at once than n).
//   PERF_QUERY=perfoff=heldmerge (more URL parameters: measure against the code without a saving, game/perfSwitches.ts),
//   PERF_SIZE=960x540 (the page's size: SwiftShader draws every pixel on the CPU), PERF_MIN_FRAMES=1 (frames each
//   scenario's counts average at least), PERF_BREAKDOWN=1 (each scenario's draws by pass and by what drew them, sorted into kinds: characters, held guns,
//   props, map, environment, effects, the first-person view; the biggest meshes by name, PERF_BREAKDOWN_TOP=30).
// A map may name its own scenarios and players: `pantry_raid:fixtures:1` plays Pantry Raid with you alone (no bots:
//   a fight in view would rightly outrank the fixtures and make the check hang on where it happened) and
//   runs only `fixtures`: you held where a portal, two jump pads and pickups are in view (FIXTURE_VIEWS), so the
//   map's lasting effects (the pads' lift, pickups' glows: game/lastingFx.ts) are drawn and counted. With a budget it
//   fails when the frames go over the draw or caster budget, an effect is in the shadow pass, or one of the view's
//   `kinds` isn't drawn in most frames (on Low too: 4 lasting places). It judges frames, not seconds: it waits for
//   PERF_FIXTURE_WARM=24 drawn frames after placing you (the effects ease in), then judges PERF_FIXTURE_FRAMES=16.
// PERF_SCENARIOS=spread,stand,clump PERF_STAND_AT=spawn_2912 PERF_MAX_STAND_DRAWS=650: `stand` holds you on one named start,
//   looking the way it looks, everybody else where the match has them, and judges the middle picture of at least five
//   after PERF_STAND_FRAMES=45 pictures there. The middle, because the sun's kept shadow is drawn afresh in a single
//   picture now and then and one such lifts a mean by dozens; after standing, because what nobody sees (the pool's
//   mirror, after 30 pictures) still draws for somebody who has only just come. Never the first scenario: the first
//   place after loading is dearer. It fails when it couldn't judge: no such start, too few pictures, you not there or
//   dead. The mean and the dearest picture are printed and fail nothing.
// SwiftShader renders on the CPU, so render times are far above a real GPU's: compare runs
// on the same machine, and read the sim and JS columns as the portable part.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const specs = (process.argv.slice(2).length ? process.argv.slice(2) : ['norman_shores', 'frost_basin']).map((a) => {
  const [id, scen, bots] = a.split(':');
  return { id, scenarios: scen ? scen.split('+') : null, bots: bots ? Number(bots) : null };
});
const PORT = process.env.PERF_PORT ?? '4296';
const GRAPHICS = (process.env.PERF_GRAPHICS ?? 'medium,low').split(',');
const SECONDS = Number(process.env.PERF_SECONDS ?? 8);
const SIM = process.env.PERF_SIM ?? '';
const BOTS = Number(process.env.PERF_BOTS ?? 96);
const SCENARIOS = (process.env.PERF_SCENARIOS ?? 'spread,clump').split(',');
const MASS_KILLS = Number(process.env.PERF_MASS_KILLS ?? 20);
/** Seconds the scenarios wait for the loading gate's warm-up to finish in the background (GameView.prewarmed). */
const PREWARM_WAIT_S = Number(process.env.PERF_PREWARM_WAIT_S ?? 300);

/**
 * A full garbage collection before a timed call (Chrome's own, over CDP): what earlier work left (the warm-up's
 * disposed stage, a scenario's fight) is collected here and not in the call timed next, which pays only for its own
 * garbage. A collection landing in a start was 26-226 ms of a 0.5 ms start (FLAKES.md, "starting explosion").
 */
async function collectGarbage(page) {
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.detach();
  } catch {}
}
const CLIENT = `http://localhost:${PORT}`;

// PERF_DIST=dir serves another build (say, one saved from before a change) for a before/after.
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

const args = process.env.PERF_GPU ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ args, ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });

/**
 * Runs inside the match (page or worker): keep the player alive. Not by health alone: one hit of 100 or more between two
 * refills still killed, and the next frames counted were the killer's view (match.ts: nothing hurts who is invulnerable).
 */
const GOD = `(m, me) => { const keep = () => { me.health = Math.max(me.health, 100); me.invulnerable = true; }; keep(); setInterval(keep, 50); return m.combatants().length; }`;
/** Runs inside the match: how often the player has died (a fall out of the map still kills). */
const DEATHS = `(m, me) => me.deaths`;
/** Runs inside the match: every player into one 40 m square around the middle of the fighting. */
const CLUMP = `(m, me, seed) => {
  const all = m.combatants().filter((c) => c.alive);
  const cx = all.reduce((s, c) => s + c.move.pos.x, 0) / all.length;
  const cz = all.reduce((s, c) => s + c.move.pos.z, 0) / all.length;
  const cy = all.reduce((s, c) => s + c.move.pos.y, 0) / all.length;
  const centre = m.nav.closestPoint({ x: cx, y: cy, z: cz }, { x: 40, y: 60, z: 40 }) ?? me.move.pos;
  let r = seed;
  const rand = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
  let placed = 0;
  for (const c of all) {
    if (c.mount) continue;
    const want = { x: centre.x + rand() * 40 - 20, y: centre.y, z: centre.z + rand() * 40 - 20 };
    const p = m.nav.closestPoint(want, { x: 6, y: 20, z: 6 });
    if (!p) continue;
    c.move = { ...c.move, pos: { x: p.x, y: p.y + 0.05, z: p.z }, velY: 0, grounded: true };
    placed++;
  }
  return placed;
}`;
/**
 * Runs inside the match: a mass casualty. Puts n living bots (either side) within 3 m of a point
 * 12 m in front of the player, then sets off one blast there that kills them (their armour and health don't matter).
 */
const MASS_PLACE = `(m, me, arg) => {
  const n = arg.n;
  // Along the camera's view (from the page), so the blast is in front of you.
  const d = arg.dir;
  const want = { x: me.move.pos.x + d.x * 12, y: me.move.pos.y, z: me.move.pos.z + d.z * 12 };
  const at = m.nav.closestPoint(want, { x: 6, y: 10, z: 6 }) ?? want;
  const victims = m.combatants().filter((c) => c.alive && c !== me && !c.mount).slice(0, n);
  let i = 0;
  for (const c of victims) {
    const a = (i++ / victims.length) * Math.PI * 2;
    const p = m.nav.closestPoint({ x: at.x + Math.cos(a) * 2.5, y: at.y, z: at.z + Math.sin(a) * 2.5 }, { x: 3, y: 6, z: 3 }) ?? at;
    c.move = { ...c.move, pos: { x: p.x, y: p.y + 0.05, z: p.z }, velY: 0, grounded: true };
    c.armor = 0;
    c.health = 1;
  }
  // Held there (they would walk off) until the blast, so everyone's view has them where they die.
  const held = victims.map((c) => [c, c.move.pos]);
  globalThis.__massHold = setInterval(() => {
    for (const [c, pos] of held) c.move = { ...c.move, pos: { ...pos }, velY: 0, grounded: true };
  }, 5);
  globalThis.__mass = { victims, at };
  return { slots: victims.map((c) => c.slot), at };
}`;
/**
 * Runs inside the match: the same layout for every build (scenario `rows`): n bots held in front of the player
 * from 5 to 65 m out (spread a little sideways, in view), unhurt, so draws, shadow casters and animation counts
 * compare between builds whatever the map's fighting does. ROWS_END lets them go.
 */
const ROWS_PLACE = `(m, me, arg) => {
  const d = arg.dir;
  const side = { x: -d.z, z: d.x };
  const bots = m.combatants().filter((c) => c.alive && c !== me && !c.mount).slice(0, arg.n);
  const held = [];
  bots.forEach((c, i) => {
    const dist = 5 + (i / bots.length) * 60;
    const lat = ((i % 5) - 2) * Math.min(4, dist * 0.12);
    const want = { x: me.move.pos.x + d.x * dist + side.x * lat, y: me.move.pos.y, z: me.move.pos.z + d.z * dist + side.z * lat };
    const p = m.nav.closestPoint(want, { x: 4, y: 30, z: 4 }) ?? want;
    held.push([c, { x: p.x, y: p.y + 0.05, z: p.z }]);
  });
  globalThis.__rowsHold = setInterval(() => {
    for (const [c, pos] of held) {
      c.move = { ...c.move, pos: { ...pos }, velY: 0, grounded: true };
      c.health = Math.max(c.health, 100);
    }
  }, 5);
  return held.length;
}`;
const ROWS_END = `() => clearInterval(globalThis.__rowsHold)`;
/**
 * Scenario `fixtures`: where you stand on each map that has it, the spot you look at (eye 1.6 m up), and the lasting
 * effects that must be drawn in most frames (`kinds`, by key before the dot). Pantry Raid: on the floor between the
 * south mouse hole (a portal, 51 m off) and the two counter pads (29-34 m), looking between them, with pickups 15-28 m
 * off in view (an armor, a health, a rifle), and the oven's four flame jets cycling out of sight beside you. The mouse
 * holes' swirl is painted (no pack effect), so the pads and the pickups' glows are what it checks: out-of-sight jets
 * must not take their places, on Low's four either.
 */
const FIXTURE_VIEWS = { pantry_raid: { at: [55, 0, 55], look: [76, 2, 22], kinds: ['pad', 'loot'] } };
/** Runs inside the match: you held at a spot (arg: [x, y, z]) on the navmesh, unhurt; FIXTURES_END lets you go. */
const FIXTURES_PLACE = `(m, me, at) => {
  const p = m.nav.closestPoint({ x: at[0], y: at[1], z: at[2] }, { x: 4, y: 10, z: 4 }) ?? { x: at[0], y: at[1], z: at[2] };
  const pos = { x: p.x, y: p.y + 0.05, z: p.z };
  globalThis.__fixHold = setInterval(() => {
    me.move = { ...me.move, pos: { ...pos }, velY: 0, vx: 0, vz: 0, grounded: true };
    me.health = Math.max(me.health, 100);
  }, 5);
  return [pos.x, pos.y, pos.z];
}`;
const FIXTURES_END = `() => clearInterval(globalThis.__fixHold)`;
/** `stand`: the start you are held on, the pictures you stand there first, how many are judged at least, how long to wait. */
const STAND_AT = process.env.PERF_STAND_AT ?? '';
const STAND_FRAMES = Number(process.env.PERF_STAND_FRAMES ?? 45);
const STAND_JUDGED = 5;
const STAND_WAIT_MS = 300000;
/** Runs inside the match: you held on the start named `id`; answers where that is and which way it looks, or null. */
const STAND_PLACE = `(m, me, id) => {
  const e = m.map.entities.find((x) => x.kind === 'spawn' && x.id === id);
  if (!e) return null;
  const [x, y, z] = e.position;
  const p = m.nav.closestPoint({ x, y, z }, { x: 4, y: 10, z: 4 }) ?? { x, y, z };
  const before = { ...me.move.pos };
  const hold = () => { me.move = { ...me.move, pos: { x: p.x, y: p.y + 0.05, z: p.z }, velY: 0, vx: 0, vz: 0, grounded: true }; };
  hold();
  globalThis.__stand = { timer: setInterval(hold, 5), before };
  return { x, z, yaw: e.yaw ?? 0 };
}`;
/** Runs inside the match: lets you go again, back where you were. */
const STAND_END = `(m, me) => {
  const s = globalThis.__stand;
  if (!s) return;
  clearInterval(s.timer);
  me.move = { ...me.move, pos: s.before };
  delete globalThis.__stand;
}`;
/** The browser's own draw calls left out (the game still makes and counts them) while you only stand, or back again. */
const emptyDraws = (page, on) =>
  page.evaluate((on) => {
    const gl = WebGL2RenderingContext.prototype;
    if (!on) {
      Object.assign(gl, window.__realDraws ?? {});
      delete window.__realDraws;
    } else if (!window.__realDraws) {
      window.__realDraws = {};
      for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
        window.__realDraws[f] = gl[f];
        gl[f] = () => {};
      }
    }
  }, on);
/** Why the picture isn't that start's, or '': you dead, or the camera elsewhere or looking another way. */
async function standOff(page, sim, at) {
  if (!(await sim('(m, me) => me.alive'))) return 'the player is dead';
  const cam = await page.evaluate(() => {
    const c = window.__cs.view.scene.activeCamera;
    const d = c.getForwardRay(1).direction;
    return { x: c.globalPosition.x, z: c.globalPosition.z, yaw: Math.atan2(d.x, d.z) };
  });
  const off = Math.hypot(cam.x - at.x, cam.z - at.z);
  if (off > 4) return `the camera is ${off.toFixed(1)} m from the start`;
  return Math.cos(cam.yaw - at.yaw) < 0.99 ? 'the camera looks another way' : '';
}
/** The fixtures view: frames drawn after you are placed before it is judged (the effects eased in), and frames judged. */
const FIXTURE_WARM_FRAMES = Number(process.env.PERF_FIXTURE_WARM ?? 24);
const FIXTURE_FRAMES = Number(process.env.PERF_FIXTURE_FRAMES ?? 16);
/** How long each of those waits may take (a CPU-rendered CI page draws under one frame a second here). */
const FIXTURE_WAIT_MS = 150000;

/** PERF_BREAKDOWN=1: a scenario's draws a frame by pass, by kind in each pass, and the biggest meshes by name. */
function printBreakdown(label, rows) {
  const top = Number(process.env.PERF_BREAKDOWN_TOP ?? 30);
  const by = (f) => {
    const m = new Map();
    for (const [k, v] of rows) m.set(f(k.split('|')), (m.get(f(k.split('|'))) ?? 0) + v);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const fmt = (list) => list.map(([k, v]) => `${k} ${Math.round(v)}`).join(', ');
  console.log(`  draws by pass (${label}): ${fmt(by(([p]) => p))}`);
  for (const [p] of by(([p]) => p)) {
    console.log(`    ${p} by kind: ${fmt(by(([q, k]) => (q === p ? k : '-')).filter(([k]) => k !== '-'))}`);
    console.log(`    ${p} by mesh: ${fmt(by(([q, k, n]) => (q === p ? `${k}: ${n}` : '-')).filter(([k]) => k !== '-').slice(0, top))}`);
  }
}
/** Waits until the page has drawn `n` more frames, or `ms` has passed; returns how many it drew. */
async function waitFrames(page, n, ms) {
  return page.evaluate(
    ([n, ms]) =>
      new Promise((done) => {
        const sc = window.__cs.view.scene;
        let k = 0;
        const t0 = performance.now();
        const o = sc.onAfterRenderObservable.add(() => {
          if (++k < n && performance.now() - t0 < ms) return;
          sc.onAfterRenderObservable.remove(o);
          done(k);
        });
        setTimeout(() => (sc.onAfterRenderObservable.remove(o), done(k)), ms);
      }),
    [n, ms],
  );
}
/** Runs inside the match: the blast (after MASS_PLACE). */
const MASS = `(m) => {
  clearInterval(globalThis.__massHold);
  const { victims, at } = globalThis.__mass;
  const centre = { x: at.x, y: at.y + 0.5, z: at.z };
  m.pendingEvents.push({ e: 'explode', s: -1, p: [centre.x, centre.y, centre.z], r: 6 });
  m.splash(centre, 6, 500, 400, null, 'core.rockets', 1, 12);
  // Anyone the blast didn't reach (a wall in the way) dies with it all the same.
  for (const c of victims) if (c.alive) m.kill(c, null, 'core.rockets');
  return victims.filter((c) => !c.alive).length;
}`;
/** Runs inside the match: per-tick sections since the last call (simProfile), and ticks run. */
const PROFILE = `(m, me, on, mod) => {
  const p = mod.simProfile;
  const w = globalThis.__simWake;
  const t = w ? [...w.tickMs].sort((a, b) => a - b) : [];
  const q = (p) => (t.length ? +t[Math.min(t.length - 1, Math.floor(p * t.length))].toFixed(2) : 0);
  const wake = w ? { tickP50: q(0.5), tickP95: q(0.95), wakes: w.wakes, ticks: w.ticks, maxBatch: w.maxBatch, dropped: w.dropped, msPerWake: w.wakes ? +(w.ms / w.wakes).toFixed(2) : 0, maxWakeMs: +w.maxWakeMs.toFixed(1) } : null;
  const out = { ticks: m.tick - (globalThis.__perfTick0 ?? m.tick), ms: Object.fromEntries(p.ms), n: Object.fromEntries(p.n), wake };
  p.reset();
  p.on = on;
  globalThis.__perfTick0 = m.tick;
  w?.reset();
  return out;
}`;

/**
 * The mass casualty: the victims are placed (and their characters given time to get there in this view), then
 * frames are recorded from the blast for 4 s (at least 12): their times, the JS part, draw calls, the ragdoll work
 * in each frame (starting the deaths' bodies, plus the effects physics and posing the ragdolls: the view's
 * startRagdoll and updateEffects, timed in the page, in both builds), and, when the view reports them, the
 * ragdolls by tier and the most ragdoll bodies awake at once.
 */
async function measureMass(page, sim) {
  const dir = await page.evaluate(() => {
    const f = window.__cs.view.camera.getForwardRay(1).direction;
    const len = Math.hypot(f.x, f.z) || 1;
    return { x: f.x / len, z: f.z / len };
  });
  const placed = await sim(MASS_PLACE, { n: MASS_KILLS, dir });
  // Their characters walk over there in this view (a CPU-rendered page can take a while) before the blast.
  for (let waited = 0; waited < 60000; waited += 1000) {
    const near = await page.evaluate(({ slots, at }) => slots.filter((s) => {
      const a = window.__cs.view.avatars.get(s);
      return a?.anim && Math.hypot(a.root.position.x - at.x, a.root.position.z - at.z) < 5;
    }).length, placed);
    if (near >= placed.slots.length * 0.9) break;
    await sleep(1000);
  }
  await collectGarbage(page);
  await page.evaluate(() => {
    const v = window.__cs.view;
    const sc = v.scene;
    const engine = sc.getEngine();
    const counter = engine._drawCalls;
    const add = counter?.addCount;
    const s = (window.__mass = { draws: [], work: [], cur: 0, bodies: 0, tiers: null, frameDraws: 0 });
    if (counter && add) counter.addCount = (n, f) => ((s.frameDraws += n), add.call(counter, n, f));
    const timed = (name) => {
      const f = v[name];
      v[name] = function (...a) {
        const t0 = performance.now();
        try {
          return f.apply(this, a);
        } finally {
          s.cur += performance.now() - t0;
        }
      };
      return () => (v[name] = f);
    };
    const restore = [timed('startRagdoll'), timed('updateEffects')];
    s.undo = () => {
      if (counter && add) counter.addCount = add;
      for (const r of restore) r();
      sc.onBeforeRenderObservable.remove(s.before);
      sc.onAfterRenderObservable.remove(s.after);
    };
    s.before = sc.onBeforeRenderObservable.add(() => (s.frameDraws = 0));
    s.after = sc.onAfterRenderObservable.add(() => {
      s.draws.push(s.frameDraws);
      s.work.push(s.cur);
      s.cur = 0;
      const st = v.ragdollStats?.();
      if (st) {
        s.bodies = Math.max(s.bodies, st.awakeBodies);
        s.tiers = st;
      }
    });
    window.__perf.reset();
    window.__perf.on = true;
  });
  const killed = await sim(MASS, 0);
  await sleep(4000);
  // A CPU-rendered page under load can draw only a frame or two in 4 s: wait for at least 12 (up to 60 s more).
  for (let waited = 0; waited < 60000 && (await page.evaluate(() => window.__perf.frames.length)) < 12; waited += 1000) await sleep(1000);
  const out = await page.evaluate(() => {
    window.__perf.on = false;
    const s = window.__mass;
    s.undo();
    const frames = window.__perf.frames;
    const avg = (a) => Math.round(a.reduce((x, v) => x + v, 0) / Math.max(1, a.length));
    return { frames, draws: avg(s.draws), work: s.work, bodies: s.bodies, tiers: s.tiers };
  });
  const sorted = out.frames.map((f) => f.dt).sort((a, b) => a - b);
  const pct = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
  return {
    killed,
    frames: out.frames.length,
    p50: pct(0.5),
    p95: pct(0.95),
    max: sorted[sorted.length - 1] ?? 0,
    jsMax: Math.max(0, ...out.frames.map((f) => f.js)),
    workMax: Math.max(0, ...out.work),
    workTotal: out.work.reduce((a, b) => a + b, 0),
    draws: out.draws,
    ragdolls: out.tiers ? { ...out.tiers, mostAwakeBodies: out.bodies } : 'not reported',
  };
}

/** A page that didn't answer for PERF_STALL_S seconds. */
class Stalled extends Error {}
const STALL_S = Number(process.env.PERF_STALL_S ?? 300);
/** Probes the page every few seconds; `stalled` rejects when one goes unanswered for STALL_S. */
function watch(page) {
  let on = true;
  const stalled = (async () => {
    while (on) {
      const t = Date.now();
      const ok = await Promise.race([page.evaluate(() => 1).then(() => true, () => true), sleep(STALL_S * 1000).then(() => false)]);
      if (!ok && on) throw new Stalled(`the page did not answer for ${STALL_S} s (${((Date.now() - t) / 1000).toFixed(0)} s), a stalled CPU-rendered page; see PERF_96.md "Warm-up hang"`);
      await sleep(3000);
    }
  })();
  stalled.catch(() => undefined);
  return { stalled, stop: () => (on = false) };
}

const results = [];
for (const spec of specs) {
  const id = spec.id;
  const scenarios = spec.scenarios ?? SCENARIOS;
  for (const graphics of GRAPHICS) {
    const [vw, vh] = (process.env.PERF_SIZE ?? '960x540').split('x').map(Number);
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
    await ctx.addInitScript(
      ([g, sim]) => {
        try {
          localStorage.setItem('tiletrigger.graphics', g);
          // One map measured: the match replays when it ends (no vote that travels to another map and a fresh worker).
          localStorage.setItem('cs.mapVote', '0');
          localStorage.setItem('tiletrigger.frameCap', '0');
          if (sim) localStorage.setItem('tiletrigger.sim', sim);
        } catch {}
      },
      [graphics, SIM],
    );
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${CLIENT}/?offline=${id}&gamemode=core.tdm&bots=${spec.bots ?? BOTS}${process.env.PERF_QUERY ? `&${process.env.PERF_QUERY}` : ''}`);
    const ok = await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && window.__sim, null, { timeout: 600000 }).then(() => true, () => false);
    if (!ok) {
      console.log(`${id}/${graphics}: match did not start ${errors.join('; ')}`);
      await ctx.close();
      continue;
    }
    // The loading gate's shader warm-up (builds that have it): how long, programs, samples. A CPU-rendered page (CI)
    // starts the match before it is done and finishes it in the background (GameView.prewarm: on frost_basin always,
    // 60-200 s): its out-of-sight stage (a character of each look, every gun three ways, every effect the map can play)
    // is drawn every frame and then disposed, so the scenarios wait for it, as the e2e flows do; until then they
    // counted its meshes and effects (up to 93 meshes and 48 effects more in a frame) and its end's work and garbage
    // landed in the timed starts and the mass casualty's frames.
    const t0Warm = Date.now();
    const warmed = await page.waitForFunction(() => window.__cs.view.prewarmed, null, { timeout: PREWARM_WAIT_S * 1000, polling: 1000 }).then(() => true, () => false);
    console.log(`${id}/${graphics}: prewarm ${JSON.stringify(await page.evaluate(() => window.__cs.view.prewarmed ?? null))}${warmed ? ` (finished ${Math.round((Date.now() - t0Warm) / 1000)} s after the match started)` : ` NOT FINISHED after ${PREWARM_WAIT_S} s: measured with the warm-up still drawing`}`);
    // Shader programs built from here on (after the loading gate): each one mid-match is a first-sight stall.
    await page.evaluate(() => {
      const e = window.__cs.view.scene.getEngine();
      const create = e.createEffect;
      window.__shaderBuilds = [];
      e.createEffect = function (...a) {
        const before = Object.keys(this._compiledEffects ?? {}).length;
        const t0 = performance.now();
        const r = create.apply(this, a);
        if (Object.keys(this._compiledEffects ?? {}).length > before) window.__shaderBuilds.push({ name: typeof a[0] === 'string' ? a[0] : (a[0]?.vertex ?? a[0]?.vertexElement ?? a[0]?.vertexSource ?? '?').toString().slice(0, 40), ms: +(performance.now() - t0).toFixed(1) });
        return r;
      };
    });
    // A watchdog for the page: a CPU-rendered page can stall for minutes (PERF_96.md, "Warm-up hang"), and its
    // calls would wait for ever. One that doesn't answer for PERF_STALL_S seconds ends this map's run.
    const watchdog = watch(page);
    try {
      await Promise.race([
        (async () => {
          const sim = (src, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [src, arg]);
          const players = await sim(GOD);
          const mode = await page.evaluate(() => window.__sim.mode ?? 'main');
          // Let streaming props, textures and shaders settle, and the bots spread out.
          await sleep(5000);
          const row = { map: id, graphics, players, sim: mode, load: loadavg()[0] };
          for (const scenario of scenarios) {
            const deaths = await sim(DEATHS);
            if (scenario === 'fixtures') {
              const view = FIXTURE_VIEWS[id];
              if (!view) throw new Error(`no fixtures view for ${id} (FIXTURE_VIEWS)`);
              row.placed = await sim(FIXTURES_PLACE, view.at);
              const [x, y, z] = row.placed;
              const d = [view.look[0] - x, view.look[1] - y - 1.6, view.look[2] - z];
              await page.evaluate((look) => Object.assign(window.__cs.input, look), { yaw: Math.atan2(d[0], d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) });
              // The effects come up, judged by drawn frames, not wall time: the game steps at most 0.1 s a frame, and eased in
              // over about two seconds (Reduce flashing on, the default) they need some 20 frames, which a CPU-rendered CI
              // page under 1 fps takes half a minute or more to draw.
              await waitFrames(page, FIXTURE_WARM_FRAMES, FIXTURE_WAIT_MS);
            }
            if (scenario === 'mass') {
              row.mass = await measureMass(page, sim);
              const r = row.mass;
              console.log(`${id} ${graphics} ${mode} mass casualty: ${r.killed} killed by one blast; frames after it: ${r.frames}, p50 ${r.p50.toFixed(1)} ms, p95 ${r.p95.toFixed(1)}, worst ${r.max.toFixed(0)} ms; ragdoll work (deaths + effects physics + posing) worst frame ${r.workMax.toFixed(1)} ms, ${r.workTotal.toFixed(0)} ms in all; game JS worst ${r.jsMax.toFixed(1)} ms, draws ${r.draws} avg; ragdolls ${JSON.stringify(r.ragdolls)}`);
              continue;
            }
            if (scenario === 'clump') row.placed = await sim(CLUMP, 7);
            if (scenario === 'rows') {
              const dir = await page.evaluate(() => {
                const f = window.__cs.view.camera.getForwardRay(1).direction;
                const len = Math.hypot(f.x, f.z) || 1;
                return { x: f.x / len, z: f.z / len };
              });
              row.placed = await sim(ROWS_PLACE, { n: Number(process.env.PERF_ROWS ?? 48), dir });
              // Their characters walk there in this view (a CPU-rendered page takes a while).
              for (let waited = 0; waited < 90000; waited += 2000) {
                if ((await page.evaluate(() => [...window.__cs.view.avatars.values()].filter((a) => a.anim && !a.culled).length)) >= row.placed * 0.8) break;
                await sleep(2000);
              }
            }
            let stand = null;
            if (scenario === 'stand') {
              const at = await sim(STAND_PLACE, STAND_AT);
              if (!at) {
                row.stand = { wrong: `no start ${STAND_AT || '(PERF_STAND_AT)'} on the map` };
                continue;
              }
              stand = { at, look: await page.evaluate(() => ({ yaw: window.__cs.input.yaw, pitch: window.__cs.input.pitch })), from: Date.now() };
              await page.evaluate((look) => Object.assign(window.__cs.input, look), { yaw: at.yaw, pitch: 0 });
              await emptyDraws(page, true);
              stand.stood = await waitFrames(page, STAND_FRAMES, STAND_WAIT_MS);
              await emptyDraws(page, false);
              // Drawn for real again before it is judged.
              await waitFrames(page, 2, STAND_WAIT_MS);
              stand.wrong = await standOff(page, sim, at);
            }
            await sim(PROFILE, true);
            await page.evaluate(() => {
              window.__perf.reset();
              window.__perf.on = true;
            });
            const t0 = Date.now();
            // Clumped: put everyone back together every 2 s (they scatter as they fight).
            while (Date.now() - t0 < SECONDS * 1000) {
              await sleep(2000);
              if (scenario === 'clump') await sim(CLUMP, Date.now() % 1000);
            }
            const frames = await page.evaluate(() => {
              window.__perf.on = false;
              return window.__perf.frames;
            });
            if (scenario === 'rows') await sim(ROWS_END);
            // What rendering draws now (2 s of frames, and at least `minFrames`): draw calls, active meshes, triangles,
            // skinned characters, particles. The fixtures view judges shares of frames, so it waits for FIXTURE_FRAMES of
            // them (held where it stands until then).
            const minFrames = scenario === 'fixtures' ? FIXTURE_FRAMES : Math.max(stand ? STAND_JUDGED : 1, Number(process.env.PERF_MIN_FRAMES ?? 1));
            const scene = await page.evaluate(async ([minFrames, waitMs, breakdown]) => {
              const sc = window.__cs.view.scene;
              const engine = sc.getEngine();
              const counter = engine._drawCalls;
              const add = counter?.addCount;
              let frameDraws = 0;
              const s = { draws: [], meshes: [], tris: [], skinned: [], casters: [], posed: [], animated: [], kinds: {}, others: {}, lasting: [] };
              // PERF_BREAKDOWN=1: each draw put down to its pass and the mesh drawing it (as client-perf.mjs does).
              const bd = breakdown ? { pass: '', mesh: null, sum: new Map(), frames: 0 } : null;
              const own = (o, key) => {
                for (let p = Object.getPrototypeOf(o); p; p = Object.getPrototypeOf(p)) if (Object.prototype.hasOwnProperty.call(p, key)) return p;
                return null;
              };
              const restore = [];
              if (bd) {
                const meshProto = own(sc.meshes.find((m) => typeof m._processRendering === 'function' && !m.isAnInstance), '_processRendering');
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
                restore.push(() => (meshProto._processRendering = draw));
                const rtts = [];
                for (const l of sc.lights) { const sm = l.getShadowGenerator?.()?.getShadowMap(); if (sm) rtts.push(sm); }
                for (const t of sc.customRenderTargets ?? []) rtts.push(t);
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
                  restore.push(() => (rttProto.render = render));
                }
              }
              const drawKind = (m) => {
                if (!m) return 'no mesh (post, sprites, layers)';
                if (m.renderingGroupId === 1) return 'first-person view';
                let n = m;
                while (n.parent) n = n.parent;
                const root = n.name ?? '';
                const nm = m.name ?? '';
                if (/gun|weapon|held|whole_weapons|static_weapons/i.test(nm) && /^(avatar|char|creature)_/.test(root)) return 'held guns';
                if (/^whole_weapons|^static_weapons|weapons\//.test(nm)) return 'held guns';
                if (/^(avatar|char|creature)_/.test(root)) return 'characters';
                if (/^env_/.test(nm)) return 'environment';
                if (/^(prop_|static_|propBatch|pb_)/.test(root) || /^(propBatch|pb_|static_)/.test(nm)) return 'props';
                if (/^foliage/.test(root) || /^foliage/.test(nm)) return 'foliage';
                if (/^gv_|^fx|flash|^sc_flame/.test(root) || /^gv_|^fx|flash/.test(nm)) return 'effects';
                if (/^(map|block|terrain|ground|city|road|path|backdrop|border|shadowProxy)/i.test(root) || /^(map_|shadowProxy)/.test(nm)) return 'map';
                return 'other';
              };
              if (counter && add) counter.addCount = (n, f) => {
                frameDraws += n;
                if (bd) {
                  const name = bd.mesh ? bd.mesh.name.replace(/[0-9]+/g, '#').slice(0, 48) : '';
                  const k = `${bd.pass || 'main'}|${drawKind(bd.mesh)}|${name}`;
                  bd.sum.set(k, (bd.sum.get(k) ?? 0) + n);
                }
                return add.call(counter, n, f);
              };
              // Timing-free counts that work on any build: skeletons posed this frame (Babylon stamps each with the
              // render id it was prepared in) and characters whose clips were evaluated (their animation gate open).
              let rid = 0;
              const before = sc.onBeforeRenderObservable.add(() => {
                frameDraws = 0;
                rid = sc.getRenderId();
              });
              const anim = sc.onAfterAnimationsObservable.add(() => {
                const gates = new Set();
                for (const a of sc._activeAnimatables ?? []) {
                  const g = a.target?._animGate;
                  if (g && !g.skip && !a._paused) gates.add(g);
                }
                s.animated.push(gates.size);
              });
              const kindOf = (m) => {
                let n = m;
                while (n.parent) n = n.parent;
                const name = n.name ?? '';
                return /^(avatar|char|creature)_/.test(name) ? 'characters' : /^(prop_|static_)/.test(name) ? 'props' : /^foliage/.test(name) ? 'foliage' : /^gv_|^fx|flash/.test(name) ? 'effects' : /^(map|block|terrain|ground|city|road|path|backdrop|border)/i.test(name) ? 'map' : 'other';
              };
              const after = sc.onAfterRenderObservable.add(() => {
                const active = sc.getActiveMeshes();
                let skinned = 0;
                for (let i = 0; i < active.length; i++) if (active.data[i].skeleton) skinned++;
                let posed = 0;
                for (const sk of sc.skeletons) if (sk._currentRenderId > rid) posed++;
                s.posed.push(posed);
                for (let i = 0; i < active.length; i++) {
                  const k = kindOf(active.data[i]);
                  s.kinds[k] = (s.kinds[k] ?? 0) + 1;
                  // What the `other` kind is, by its root's name (debris, splat_scorch, zone_smoke, puff …).
                  if (k === 'other') {
                    let n = active.data[i];
                    while (n.parent) n = n.parent;
                    const name = (n.name ?? '?').replace(/[0-9]+/g, '#').slice(0, 24);
                    s.others[name] = (s.others[name] ?? 0) + 1;
                  }
                }
                s.draws.push(frameDraws);
                s.meshes.push(active.length);
                s.tris.push(sc.getActiveIndices() / 3);
                s.skinned.push(skinned);
                s.casters.push(window.__cs.view.atmosphere?.casterCount ?? 0);
                // The lasting effects drawn this frame, by kind (portal, pad, loot, fire …).
                const live = window.__cs.view.lasting?.live;
                if (live) s.lasting.push([...live.values()].filter((l) => !l.h.done).map((l) => l.fx.split('.')[0]));
              });
              await new Promise((r) => setTimeout(r, 2000));
              // A CPU-rendered page (CI) can draw fewer than one frame in 2 s: wait for `minFrames`, up to `waitMs` more.
              for (let waited = 0; s.draws.length < minFrames && waited < waitMs; waited += 250) await new Promise((r) => setTimeout(r, 250));
              sc.onBeforeRenderObservable.remove(before);
              sc.onAfterRenderObservable.remove(after);
              sc.onAfterAnimationsObservable.remove(anim);
              if (counter && add) counter.addCount = add;
              for (const r of restore) r();
              const avg = (a) => Math.round(a.reduce((x, v) => x + v, 0) / Math.max(1, a.length));
              // Characters drawn (in view) now, for draws per character.
              const shown = [...window.__cs.view.avatars.values()].filter((a) => a.anim && !a.culled).length;
              // Effects (flashes, hits, explosions) never belong in the shadow pass: a second draw each, for a wrong shadow.
              const effectCasters = sc.lights.flatMap((l) => l.getShadowGenerator?.()?.getShadowMap()?.renderList ?? []).filter((m) => m.metadata?.effect).length;
              // Characters in view by distance band (the animation LOD's tiers: every frame, 30 Hz, 15 Hz, 10 Hz).
              const cam = sc.activeCamera.globalPosition;
              const bands = { '<15': 0, '15-35': 0, '35-70': 0, '>70': 0 };
              for (const a of window.__cs.view.avatars.values()) {
                if (!a.anim || a.culled || !a.root.isEnabled()) continue;
                const d = Math.hypot(a.root.position.x - cam.x, a.root.position.z - cam.z);
                bands[d < 15 ? '<15' : d < 35 ? '15-35' : d < 70 ? '35-70' : '>70']++;
              }
              // The shadow map's casters by kind (its own per-frame list), and how many characters cast.
              const casterKinds = {};
              let castingCharacters = 0;
              const otherNames = {};
              const map = sc.lights.map((l) => l.getShadowGenerator?.()?.getShadowMap()).find(Boolean);
              if (map?.getCustomRenderList && map.renderList) {
                const list = map.getCustomRenderList(0, map.renderList, map.renderList.length) ?? map.renderList;
                const roots = new Set();
                for (const m of list) {
                  if (!m.isEnabled()) continue;
                  const k = kindOf(m);
                  casterKinds[k] = (casterKinds[k] ?? 0) + 1;
                  if (k === 'other') {
                    let r = m;
                    while (r.parent) r = r.parent;
                    const name = (r.name ?? '?').replace(/[_\d]+$/, '');
                    otherNames[name] = (otherNames[name] ?? 0) + 1;
                  }
                  if (k === 'characters') {
                    let r = m;
                    while (r.parent) r = r.parent;
                    roots.add(r);
                  }
                }
                castingCharacters = roots.size;
              }
              const n = Math.max(1, s.draws.length);
              const kinds = Object.fromEntries(Object.entries(s.kinds).map(([k, v]) => [k, Math.round(v / n)]));
              const activeOther = Object.entries(s.others).map(([k, v]) => [k, Math.round(v / n)]).sort((a, b) => b[1] - a[1]).slice(0, 8);
              // Lasting effects: the most drawn at once, and the share of frames that drew each kind.
              const lastingShare = {};
              for (const f of s.lasting) for (const k of new Set(f)) lastingShare[k] = (lastingShare[k] ?? 0) + 1 / Math.max(1, s.lasting.length);
              for (const k of Object.keys(lastingShare)) lastingShare[k] = +lastingShare[k].toFixed(2);
              return { lasting: Math.max(0, ...s.lasting.map((f) => f.length)), lastingShare, frames: s.draws.length, draws: avg(s.draws), each: s.draws, meshes: avg(s.meshes), tris: avg(s.tris), skinned: avg(s.skinned), casters: avg(s.casters), effectCasters, shown, skeletons: sc.skeletons.length, particles: sc.particleSystems.length, lights: sc.lights.length, posed: avg(s.posed), animated: avg(s.animated), bands, activeByKind: kinds, activeOther, casterKinds, castingCharacters, otherCasters: Object.entries(otherNames).sort((a, b) => b[1] - a[1]).slice(0, 6), shaders: window.__cs.view.shaderCount?.() ?? Object.keys(engine._compiledEffects ?? {}).length, breakdown: bd ? [...bd.sum].map(([k, v]) => [k, +(v / n).toFixed(1)]) : null };
            }, [minFrames, scenario === 'fixtures' ? FIXTURE_WAIT_MS : stand ? STAND_WAIT_MS : 30000, process.env.PERF_BREAKDOWN === '1']);
            const died = (await sim(DEATHS)) - deaths;
            if (died) console.log(`  the measured player died ${died} time${died > 1 ? 's' : ''} in ${scenario}: some of its frames are the killer's view`);
            if (scene.breakdown) printBreakdown(`${id} ${graphics} ${scenario}`, scene.breakdown);
            if (scenario === 'fixtures') await sim(FIXTURES_END);
            if (stand) {
              const each = scene.each;
              if (stand.stood < STAND_FRAMES) stand.wrong ||= `stood there for ${stand.stood} pictures (wanted ${STAND_FRAMES})`;
              if (each.length < STAND_JUDGED) stand.wrong ||= `${each.length} pictures drawn (wanted ${STAND_JUDGED})`;
              if (died) stand.wrong ||= 'the player died there';
              stand.wrong ||= await standOff(page, sim, stand.at);
              stand.middle = each.slice().sort((a, b) => a - b)[Math.floor(each.length / 2)] ?? 0;
              await sim(STAND_END);
              await page.evaluate((look) => Object.assign(window.__cs.input, look), stand.look);
              console.log(`${id} ${graphics} stand at ${STAND_AT}: ${stand.middle} draws in the middle of ${each.length} pictures (mean ${scene.draws}, dearest ${Math.max(0, ...each)}: ${each.join(' ')}), after ${stand.stood} there; ${((Date.now() - stand.from) / 1000).toFixed(0)} s${stand.wrong ? `; NOT JUDGED: ${stand.wrong}` : ''}`);
            }
            const prof = await sim(PROFILE, false);
            const wall = (Date.now() - t0) / 1000;
            const avg = (k) => frames.reduce((s, f) => s + f[k], 0) / Math.max(1, frames.length);
            const sorted = frames.map((f) => f.dt).sort((a, b) => a - b);
            const pct = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
            const ticks = Math.max(1, prof.ticks);
            const per = (k) => (prof.ms[k] ?? 0) / ticks;
            const physics = per('players') + per('mounts');
            const total = Object.values(prof.ms).reduce((s, v) => s + v, 0) - (prof.ms.move ?? 0) - (prof.ms.nav ?? 0) - (prof.ms.commit ?? 0);
            row[scenario] = {
              died,
              ...(stand ? { middle: stand.middle, wrong: stand.wrong } : {}),
              frames: frames.length,
              fps: frames.length / wall,
              dt: avg('dt'),
              p50: pct(0.5),
              p95: pct(0.95),
              max: sorted[sorted.length - 1] ?? 0,
              sim: avg('sim'),
              ticksPerFrame: avg('ticks'),
              maxBatch: Math.max(0, ...frames.map((f) => f.batch)),
              msg: avg('msg'),
              js: avg('js'),
              render: avg('render'),
              other: Math.max(0, avg('dt') - avg('sim') - avg('msg') - avg('js') - avg('render')),
              tickRate: prof.ticks / wall,
              // Share of the page's thread (ms per second) taken by the simulation and by handling its messages.
              simShare: frames.reduce((a, f) => a + f.sim, 0) / wall,
              msgShare: frames.reduce((a, f) => a + f.msg, 0) / wall,
              tick: { bots: per('bots'), physics, nav: per('nav'), move: per('move'), rest: total / ticks - per('bots') - physics, total: total / ticks },
              wake: prof.wake,
              scene,
              // The per-system split and counts (builds with the perf tools: docs/PERF_TOOLS.md), ms / count a frame.
              ...(frames[0]?.sys ? { sys: frames[0].sys.map((_, i) => +(frames.reduce((a, f) => a + (f.sys[i] ?? 0), 0) / frames.length).toFixed(2)), counts: frames[0].n.map((_, i) => +(frames.reduce((a, f) => a + (f.n[i] ?? 0), 0) / frames.length).toFixed(2)) } : {}),
            };
            const r = row[scenario];
            console.log(
              `${id} ${graphics} ${mode} ${scenario}:${r.sys ? ` split [avatars, anim, skin, fx, ragdoll, flames, hud, shadow, post, cull] ${JSON.stringify(r.sys)} counts [animated, skinned, ragdolls, lasting, effects, built] ${JSON.stringify(r.counts)} |` : ''} ${r.fps.toFixed(1)} fps, frame ${r.dt.toFixed(1)} ms (p50 ${r.p50.toFixed(1)}, p95 ${r.p95.toFixed(1)}, max ${r.max.toFixed(0)}) = sim ${r.sim.toFixed(1)} (${r.ticksPerFrame.toFixed(2)} ticks, max ${r.maxBatch}; ${r.simShare.toFixed(0)} ms/s) + msg ${r.msg.toFixed(1)} (${r.msgShare.toFixed(0)} ms/s) + js ${r.js.toFixed(1)} + render ${r.render.toFixed(1)} + other ${r.other.toFixed(1)} | ${r.tickRate.toFixed(1)} ticks/s, tick ${r.tick.total.toFixed(2)} ms = bots ${r.tick.bots.toFixed(2)} + physics ${r.tick.physics.toFixed(2)} + rest ${r.tick.rest.toFixed(2)}${prof.wake ? ` | worker wakes: ${JSON.stringify(prof.wake)}` : ''}${scenario === 'clump' || scenario === 'rows' || scenario === 'fixtures' ? ` | ${row.placed} placed` : ''} | scene ${JSON.stringify(scene)}`,
            );
          }
          // What starting each effect costs now, mid-fight: an explosion, both hits, a muzzle flash of every kind
          // (on a fresh rig, as a player's first shot builds one). Each was built while the match loaded.
          await collectGarbage(page);
          row.fx = await page.evaluate(async () => {
            const v = window.__cs.view;
            const ray = v.scene.activeCamera.getForwardRay(6);
            const at = ray.origin.add(ray.direction.scale(6));
            const p = { x: at.x, y: at.y, z: at.z };
            const times = {};
            // Three starts of each, the median kept, as for the flashes below: one start is under a millisecond when
            // the page has the core and 26-44 ms when it loses a time slice or collects garbage mid-call (CI,
            // frost_basin medium "starting explosion": 0.6, 1, 26 and 44 ms on the same code). The first start is
            // logged beside it, so a cost paid only once (something built on first use) still shows.
            const firsts = {};
            const time = (k, f) => {
              const ms = [0, 1, 2].map(() => {
                const t0 = performance.now();
                f();
                return Math.round((performance.now() - t0) * 10) / 10;
              });
              firsts[k] = ms[0];
              times[k] = ms.slice().sort((x, y) => x - y)[1];
            };
            time('explosion', () => v.explosion(p, 4));
            time('hit heavy', () => v.hitFx(p, 'heavy'));
            time('hit melee', () => v.hitFx(p, 'melee'));
            // Lightning (Electric FX): a gun's chain of two jumps and an arc sentry's bolt.
            time('arc', () => v.addArc([p, { x: p.x + 3, y: p.y, z: p.z }, { x: p.x + 3, y: p.y, z: p.z + 3 }], '#9fd8ff', 'default'));
            time('arc sentry', () => v.addArc([p, { x: p.x, y: p.y + 2, z: p.z + 4 }], '#8f7bff', 'mount'));
            // Lasting effects (fires, glows, balls): the first of each kind the map can start, started and stopped; three
            // rounds, the median kept as above (one start each was judged alone: CI's "starting lasting shield.spawn
            // 89.1 ms" and "charge.sentry_arc 42.7 ms" beside 0.4-1.1 ms for the same start in the other runs and
            // graphics of the same job). The first round's time is logged with the first starts.
            if (v.lastingProbe) {
              const rounds = [0, 1, 2].map(() => v.lastingProbe(p));
              for (const k of Object.keys(rounds[0])) {
                firsts[k] = rounds[0][k];
                times[k] = rounds.map((r) => r[k] ?? 0).sort((x, y) => x - y)[1];
              }
            }
            const pack = await fetch(new URL('vfx/muzzle_flash.json', document.baseURI)).then((r) => r.json(), () => null);
            // Three fresh rigs per flash, the median kept: the page shares 4 cores with 96 bots and a CPU renderer,
            // so one sample can be a lost time slice rather than the code.
            const Rig = v.flashRig.constructor;
            for (const id of Object.keys(pack?.effects ?? {})) {
              const ms = [0, 1, 2].map((i) => {
                const rig = new Rig(v.scene, `perfRig_${id}_${i}`);
                const t0 = performance.now();
                rig.fire(id, 0.2);
                const took = performance.now() - t0;
                rig.dispose();
                return took;
              });
              times[`flash ${id}`] = Math.round(ms.sort((x, y) => x - y)[1] * 10) / 10;
            }
            return { times, firsts };
          });
          row.fxFirst = row.fx.firsts;
          row.fx = row.fx.times;
          row.shaderBuilds = await page.evaluate(() => window.__shaderBuilds);
          const names = {};
          for (const b of row.shaderBuilds) names[b.name] = (names[b.name] ?? 0) + 1;
          console.log(`  shaders built after the loading gate (mid-match, effect starts included): ${row.shaderBuilds.length} ${JSON.stringify(names)}`);
          const slowest = Object.entries(row.fx).sort((a, b) => b[1] - a[1])[0];
          console.log(`  effects: slowest start ${slowest ? `${slowest[0]} ${slowest[1]} ms` : '-'} (${JSON.stringify(row.fx)}; first starts ${JSON.stringify(row.fxFirst)})`);
          if (errors.length) console.log(`  page errors: ${errors.slice(0, 3).join('; ')}`);
          results.push(row);
        })(),
        watchdog.stalled,
      ]);
    } catch (e) {
      if (!(e instanceof Stalled)) throw e;
      console.log(`${id}/${graphics}: ${e.message}`);
      results.push({ map: id, graphics, stalled: e.message });
    } finally {
      watchdog.stop();
    }
    await Promise.race([ctx.close(), sleep(10000)]);
  }
}
if (process.env.PERF_JSON) writeFileSync(process.env.PERF_JSON, JSON.stringify(results, null, 2));
await Promise.race([browser.close(), sleep(10000)]);
stop();
const budget = Number(process.env.PERF_MAX_DRAWS ?? 0);
const over = budget ? results.filter((r) => (r.clump?.scene.draws ?? 0) > budget || (r.fixtures?.scene.draws ?? 0) > budget) : [];
// PERF_MAX_SPREAD_DRAWS=n: the same budget for the spread scenario (players where the match put them), for a map whose
// own size is what is being held (St. Jasper's at High: docs/core-feel/2026-12-11-review.md, S6).
const spreadBudget = Number(process.env.PERF_MAX_SPREAD_DRAWS ?? 0);
const overSpread = spreadBudget ? results.filter((r) => (r.spread?.scene.draws ?? 0) > spreadBudget) : [];
for (const r of overSpread) console.log(`OVER BUDGET: ${r.map} ${r.graphics} spread draws ${r.spread.scene.draws} > ${spreadBudget}`);
const spreadUnmeasured = spreadBudget ? results.filter((r) => !r.stalled && !(r.spread?.scene.frames > 0)).map((r) => `${r.map}/${r.graphics} spread`) : [];
for (const u of spreadUnmeasured) console.log(`NOT MEASURED: ${u} (no spread frame was drawn)`);
// PERF_MAX_STAND_DRAWS=n: the middle picture on the start PERF_STAND_AT names (`stand`), beside the start the match draws by lot.
const standBudget = Number(process.env.PERF_MAX_STAND_DRAWS ?? 0);
const standRuns = standBudget ? specs.flatMap((spec) => GRAPHICS.map((g) => ({ name: `${spec.id} ${g} stand at ${STAND_AT}`, r: results.find((r) => r.map === spec.id && r.graphics === g) }))).filter(({ r }) => !r?.stalled) : [];
const standFails = standRuns.flatMap(({ name, r }) => (!r?.stand || r.stand.wrong ? [`NOT MEASURED: ${name} (${r?.stand?.wrong ?? "the match didn't start or PERF_SCENARIOS has no stand"})`] : r.stand.middle > standBudget ? [`OVER BUDGET: ${name} draws ${r.stand.middle} > ${standBudget} in the middle picture`] : []));
for (const f of standFails) console.log(f);
if (standBudget && standRuns.length && !standFails.length) console.log(`stand draw budget: within ${standBudget} draws (${standRuns.map(({ name, r }) => `${name} ${r.stand.middle}`).join(', ')})`);
for (const r of over) console.log(`OVER BUDGET: ${r.map} ${r.graphics} ${(r.clump?.scene.draws ?? 0) > budget ? `clumped draws ${r.clump.scene.draws}` : `fixtures draws ${r.fixtures.scene.draws}`} > ${budget}`);
// A budget check needs something measured: a map that never started, or no frame drawn in the window, fails it.
// (Its gate scenario: `clump`, or `fixtures` for a map run for that alone.)
const gateOf = (spec) => ((spec.scenarios ?? SCENARIOS).includes('fixtures') && !(spec.scenarios ?? SCENARIOS).includes('clump') ? 'fixtures' : 'clump');
const unmeasured = budget ? specs.flatMap((spec) => GRAPHICS.filter((g) => !results.some((r) => r.map === spec.id && r.graphics === g && (r.stalled || r[gateOf(spec)]?.scene.frames > 0))).map((g) => `${spec.id}/${g}`)) : [];
for (const u of unmeasured) console.log(`NOT MEASURED: ${u} (the match didn't start or no gate frame was drawn)`);
const stalled = results.filter((r) => r.stalled);
// Shadow casters (clumped frames), effects in the shadow pass, and what starting an effect costs.
const casterBudget = Number(process.env.PERF_MAX_CASTERS ?? 0);
const fxBudget = Number(process.env.PERF_MAX_FX_MS ?? 0);
const checking = budget || casterBudget || fxBudget;
const fails = [];
/** The fixtures view: each of its kinds drawn in at least this share of its frames. */
const FIXTURE_SHARE = 0.8;
for (const r of results.filter((x) => !x.stalled)) {
  if (casterBudget && (r.clump?.scene.casters ?? 0) > casterBudget) fails.push(`${r.map} ${r.graphics}: clumped frames average ${r.clump.scene.casters} shadow casters > ${casterBudget} (${r.clump.scene.shown} characters in view)`);
  for (const sc of ['spread', 'clump', 'fixtures']) if (checking && r[sc]?.scene.effectCasters) fails.push(`${r.map} ${r.graphics} ${sc}: ${r[sc].scene.effectCasters} effect meshes in the shadow pass`);
  // The fixtures view: its casters within budget, and the portal, the pads and a pickup's glow drawn in most frames
  // (a place lost to an effect out of sight, or handed back and forth, shows as a share under FIXTURE_SHARE).
  const fx = r.fixtures?.scene;
  if (checking && fx && fx.frames > 0 && fx.frames < FIXTURE_FRAMES / 2) fails.push(`${r.map} ${r.graphics} fixtures: only ${fx.frames} frames drawn in ${FIXTURE_WAIT_MS / 1000} s (wanted ${FIXTURE_FRAMES})`);
  if (checking && fx && fx.frames > 0) {
    if (casterBudget && fx.casters > casterBudget) fails.push(`${r.map} ${r.graphics} fixtures: ${fx.casters} shadow casters > ${casterBudget}`);
    for (const k of FIXTURE_VIEWS[r.map]?.kinds ?? []) if ((fx.lastingShare?.[k] ?? 0) < FIXTURE_SHARE) fails.push(`${r.map} ${r.graphics} fixtures: the ${k} effect was drawn in ${Math.round((fx.lastingShare?.[k] ?? 0) * 100)} % of frames (< ${FIXTURE_SHARE * 100} %; ${JSON.stringify(fx.lastingShare)})`);
  }
  for (const [k, ms] of Object.entries(r.fx ?? {})) if (fxBudget && ms > fxBudget) fails.push(`${r.map} ${r.graphics}: starting ${k} took ${ms} ms > ${fxBudget}`);
}
// Mass casualty: the worst frame after the blast, its draws, and ragdoll bodies awake at once.
const massMs = Number(process.env.PERF_MAX_MASS_MS ?? 0);
const massDraws = Number(process.env.PERF_MAX_MASS_DRAWS ?? 0);
const massBodies = Number(process.env.PERF_MAX_MASS_BODIES ?? 0);
for (const r of results.filter((x) => !x.stalled)) {
  if (!SCENARIOS.includes('mass')) break;
  if (!r.mass || r.mass.frames === 0) {
    if (massMs || massDraws || massBodies) fails.push(`${r.map} ${r.graphics}: mass casualty not measured`);
    continue;
  }
  if (r.mass.killed < MASS_KILLS / 2 && (massMs || massDraws || massBodies)) fails.push(`${r.map} ${r.graphics}: the mass-casualty blast killed only ${r.mass.killed}`);
  if (massMs && r.mass.workMax > massMs) fails.push(`${r.map} ${r.graphics}: ragdoll work in a frame after the mass-casualty blast ${r.mass.workMax.toFixed(1)} ms > ${massMs}`);
  if (massDraws && r.mass.draws > massDraws) fails.push(`${r.map} ${r.graphics}: frames after the mass-casualty blast average ${r.mass.draws} draws > ${massDraws}`);
  if (massBodies && typeof r.mass.ragdolls === 'object' && r.mass.ragdolls.mostAwakeBodies > massBodies) fails.push(`${r.map} ${r.graphics}: ${r.mass.ragdolls.mostAwakeBodies} ragdoll bodies awake at once > ${massBodies}`);
}
if ((massMs || massDraws || massBodies) && SCENARIOS.includes('mass')) console.log(`mass casualty: ${results.filter((r) => r.mass).map((r) => `${r.map} ${r.graphics} ${r.mass.killed} killed, worst frame's ragdoll work ${r.mass.workMax.toFixed(1)} ms, ${r.mass.draws} draws`).join('; ')}`);
for (const f of fails) console.log(`OVER BUDGET: ${f}`);
if (checking && !fails.length && results.some((r) => r.fixtures)) console.log(`fixtures view: ${results.filter((r) => r.fixtures).map((r) => `${r.map} ${r.graphics} ${r.fixtures.scene.draws} draws, ${r.fixtures.scene.casters} casters, up to ${r.fixtures.scene.lasting} lasting effects ${JSON.stringify(r.fixtures.scene.lastingShare)}`).join('; ')}`);
if (checking && !fails.length && results.some((r) => r.clump)) console.log(`shadow and effects budget: ${results.filter((r) => r.clump).map((r) => `${r.map} ${r.graphics} ${r.clump.scene.casters} casters, slowest effect ${Math.max(0, ...Object.values(r.fx ?? {}))} ms`).join('; ')}`);
if (budget && !over.length && !unmeasured.length && !stalled.length) console.log(`draw budget: every gate frame within ${budget} draws (${results.filter((r) => r.clump || r.fixtures).map((r) => `${r.map} ${r.graphics} ${(r.clump ?? r.fixtures).scene.draws}`).join(', ')})`);
// On GitHub, each failure is also an annotation, readable through the API without the log.
if (process.env.GITHUB_ACTIONS) {
  for (const r of over) console.log(`::error title=perf over budget::${r.map} ${r.graphics} clumped draws ${r.clump.scene.draws} > ${budget}`);
  for (const u of unmeasured) console.log(`::error title=perf not measured::${u}`);
  for (const r of stalled) console.log(`::error title=perf stalled::${r.map} ${r.graphics}: ${String(r.stalled).slice(0, 300)}`);
  for (const f of fails) console.log(`::error title=perf over budget::${f}`);
  for (const f of standFails) console.log(`::error title=perf ${f.startsWith('NOT') ? 'not measured' : 'over budget'}::${f}`);
}
if (spreadBudget && !overSpread.length && !spreadUnmeasured.length) console.log(`spread draw budget: within ${spreadBudget} draws (${results.filter((r) => r.spread).map((r) => `${r.map} ${r.graphics} ${r.spread.scene.draws}`).join(', ')})`);
process.exit(over.length || standFails.length || overSpread.length || spreadUnmeasured.length || stalled.length || unmeasured.length || fails.length ? 1 : 0);
