// PROTO AS-B5/B6 JADE-D, contrast part (independent review, branch proto/as-b5-jade-d, never merged): players, flags
// and pickups in front of four plain walls, as a match draws them.
//
//   node tools/proto/asb5-contrast-run.mjs --out <dir> [--q low|high] [--seats 1|2] [--walls ochre,clay,ivory,lapis]
//        [--hours 12.25,7.5,23] [--looks own,core.astronaut] [--port 4348]
//
// Needs the client built with tools/proto/asb5-jaded-fixture.mjs on (the same build as asb5-jaded-run.mjs). No new
// build and no map file: the built review map's chunk is served with other contents for the length of the run (one
// wall, two floors, two flags, four pickups; made from the built chunk's own document below) and put back at the end.
// Nothing is switched on, nothing is written into maps/ or content/.
//
// The stage (m; the wall's south face is z = 0, sunlit at noon; x runs east):
//   wall      20 x 4 x 0.5, one plain paint (WALLS below, by id)
//   floor     pale (core.pbr_limestone) west of x = 0, dark (core.dark_brick) east of it, 8 m deep
//   fighters  the orange team's (embers) at x = -6 and the blue team's (tide) at x = -3.5, 0.6 m before the wall:
//             two of the match's own bots, held, drawn as the game draws them (body, outline, tag, glow)
//   flags     the orange team's at x = 3, the blue team's at x = 6, 1.3 m before the wall (Capture the Flag's own)
//   pickups   a rifle and a small health pack on each floor, 3 m before the wall (x = -7.5, -2, 2, 7.5)
// Pictures per wall and hour: the west half at 6 m, the east half at 6 m, everything at 18 m; with two seats both
// seats stand at the same place. --looks: 'own' is the body the match gave each bot; any other id (a look of the
// game's, e.g. core.astronaut) is put on both fighters for a second set of the west and the far picture.
// Each picture three times in one task (no game frame between): a as it is, m with every solid piece of the things
// painted flat (magenta; the floor rings cyan, the fighters' tags yellow: their outlines to the pixel), b with the
// things gone.
// Reduce flashing is left at its default (on). Software rendering: pictures and counts, never a frame rate.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const OUT = a.out, Q = a.q ?? 'high', SEATS = Number(a.seats ?? 1), PORT = Number(a.port ?? 4348);
const WALLS = {
  ochre: { material: 'core.plaster', tint: '#e8c078' },
  clay: { material: 'core.red_clay', tint: null },
  ivory: { material: 'core.plaster', tint: '#f1dab2' },
  lapis: { material: 'core.lapis', tint: null },
};
const WANT = String(a.walls ?? 'ochre,clay,ivory,lapis').split(',');
const HOURS = String(a.hours ?? '12.25').split(',');
const LOOKS = String(a.looks ?? 'own').split(',');
const [W, H] = [1280, 720];
const EYE = 1.6;
const ROOT = new URL('../../', import.meta.url).pathname;
const ASSETS = `${ROOT}packages/client/dist/assets/`;
const CHUNK = ASSETS + readdirSync(ASSETS).find((f) => /^asb5_jaded-.*\.js$/.test(f));
const BUILT = readFileSync(CHUNK, 'utf8');
// (The review map as built, or a stage of this script that a killed run left there: either gives the document's frame.)
if (!/asb5_jaded/.test(BUILT)) throw new Error('the map chunk is not the review map');
const base = (await import(`data:text/javascript;base64,${Buffer.from(BUILT).toString('base64')}`)).default;
process.on('exit', () => writeFileSync(CHUNK, BUILT));
process.on('SIGTERM', () => process.exit(143));
process.on('SIGINT', () => process.exit(130));
mkdirSync(OUT, { recursive: true });

// ---- The stage ----
const block = (id, position, size, material, tint) => ({ ...base.entities.find((e) => e.kind === 'block'), id, position, size, material, tint });
const THINGS = {
  orange: { x: -6, z: -0.6, w: 2.2, h: 2.4, floor: 'pale' }, blue: { x: -3.5, z: -0.6, w: 2.2, h: 2.4, floor: 'pale' },
  flagOrange: { x: 3, z: -1.3, w: 2.6, h: 2.9, floor: 'dark' }, flagBlue: { x: 6, z: -1.3, w: 2.6, h: 2.9, floor: 'dark' },
  riflePale: { x: -7.5, z: -3, w: 1.6, h: 1.2, floor: 'pale' }, healthPale: { x: -2, z: -3, w: 1.2, h: 1.0, floor: 'pale' },
  rifleDark: { x: 2, z: -3, w: 1.6, h: 1.2, floor: 'dark' }, healthDark: { x: 7.5, z: -3, w: 1.2, h: 1.0, floor: 'dark' },
};
const stageDoc = (wall, hour) => ({
  ...base,
  metadata: { ...base.metadata, supportedModes: ['core.tdm', 'core.ctf'] },
  setPieces: [], setPieceDefs: [],
  timeOfDay: Number(hour), dayCycle: 0,
  entities: [
    block('wall_001', [0, 0, 0.25], [20, 4, 0.5], WALLS[wall].material, WALLS[wall].tint),
    block('floor_pale', [-5, -0.1, -4], [10, 0.1, 8], 'core.pbr_limestone', null),
    block('floor_dark', [5, -0.1, -4], [10, 0.1, 8], 'core.dark_brick', null),
    { id: 'flag_embers', kind: 'flag', position: [THINGS.flagOrange.x, 0, THINGS.flagOrange.z], yaw: 0, team: 'embers' },
    { id: 'flag_tide', kind: 'flag', position: [THINGS.flagBlue.x, 0, THINGS.flagBlue.z], yaw: 0, team: 'tide' },
    { id: 'pickup_001', kind: 'pickup', position: [THINGS.riflePale.x, 0, THINGS.riflePale.z], item: 'core.weapon_rifle', respawnSeconds: null },
    { id: 'pickup_002', kind: 'pickup', position: [THINGS.healthPale.x, 0, THINGS.healthPale.z], item: 'core.health_small', respawnSeconds: null },
    { id: 'pickup_003', kind: 'pickup', position: [THINGS.rifleDark.x, 0, THINGS.rifleDark.z], item: 'core.weapon_rifle', respawnSeconds: null },
    { id: 'pickup_004', kind: 'pickup', position: [THINGS.healthDark.x, 0, THINGS.healthDark.z], item: 'core.health_small', respawnSeconds: null },
    { id: 'spawn_a', kind: 'spawn', position: [-30, 0, -50], yaw: 0, faction: null },
    { id: 'spawn_b', kind: 'spawn', position: [30, 0, -50], yaw: 0, faction: null },
  ],
});
const chunkOf = (doc) => `const k=${JSON.stringify(doc)};export default k;export const ${Object.keys(base).map((key) => `${key}=k.${key}`).join(',')};`;
// A thing's box in the world (for its place in the picture): a quad facing south at the thing's own depth.
const quad = (id, t) => ({ id, pts: [[t.x - t.w / 2, -0.05, t.z], [t.x + t.w / 2, -0.05, t.z], [t.x - t.w / 2, t.h, t.z], [t.x + t.w / 2, t.h, t.z]] });
// (A pickup's box lies on the floor too: its ring.)
const flat = (id, t) => ({ id: `${id}-floor`, pts: [[t.x - t.w / 2, 0, t.z - 0.8], [t.x + t.w / 2, 0, t.z - 0.8], [t.x - t.w / 2, 0, t.z + 0.8], [t.x + t.w / 2, 0, t.z + 0.8]] });
const REGS = Object.entries(THINGS).flatMap(([id, t]) => [quad(id, t), flat(id, t)]);
const SHOTS = [
  { name: 'west-6', pos: [-4.75, 0, -6.6], look: [-4.75, 1.3, 0] },
  { name: 'east-6', pos: [4.75, 0, -6.6], look: [4.75, 1.3, 0] },
  { name: 'all-18', pos: [0, 0, -18.6], look: [0, 1.6, 0] },
];
const aim = (v) => { const dx = v.look[0] - v.pos[0], dy = v.look[1] - (v.pos[1] + EYE), dz = v.look[2] - v.pos[2]; return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };

// ---- In the page: the place, the settling and the picture are asb5-jaded-run.mjs's own (taken from its text) ----
const RUN = readFileSync(new URL('./asb5-jaded-run.mjs', import.meta.url), 'utf8');
const fn = (name) => { const i = RUN.indexOf(`async function ${name}(`); const j = RUN.indexOf('\n}\n', i); if (i < 0 || j < 0) throw new Error(`no ${name} in asb5-jaded-run.mjs`); return RUN.slice(i, j + 2); };
const SRC = { place: fn('pagePlace'), settle: fn('pageSettle'), grab: fn('pageGrab') };

/**
 * The stage's things three times in one task: a as it is, m with their solid pieces flat magenta, b without them.
 * A thing: every drawn mesh that is no part of the level and stands on the stage (its box's middle inside the stage,
 * smaller than 6 m; a batch of thin instances when one of them stands there), and the two fighters' own meshes.
 */
async function pageStage([slots, regions, grabSrc]) {
  const grab = new Function(`return (${grabSrc})`)();
  const v = window.__cs.view, sc = v.scene;
  const inStage = (p) => p.x > -10 && p.x < 10 && p.y > -0.3 && p.y < 5 && p.z > -7.5 && p.z < -0.02;
  const own = new Set();
  for (const s of slots) { const av = v.avatars?.get?.(s); if (av) for (const m of av.root.getChildMeshes(false)) if (m !== av.placeholder) own.add(m); }
  const things = [];
  for (const m of sc.meshes) {
    if (!m.isEnabled() || !m.isVisible || !(m.getTotalVertices?.() > 0)) continue;
    if (own.has(m)) { things.push(m); continue; }
    if (/^(map_|terrain|sky|ground|cloud|sun|moon|star|backdrop|water)/i.test(m.name) || m.skeleton) continue;
    if (m.parent && sc.cameras.includes(m.parent)) continue;
    if (m.thinInstanceCount > 0) {
      const ms = m.thinInstanceGetWorldMatrices?.() ?? [];
      if (ms.some((x) => inStage({ x: x.m[12], y: x.m[13], z: x.m[14] }))) things.push(m);
      continue;
    }
    m.computeWorldMatrix(true);
    const b = m.getBoundingInfo().boundingBox, c = b.centerWorld, e = b.extendSizeWorld;
    if (inStage(c) && Math.max(e.x, e.y, e.z) < 3) things.push(m);
  }
  const solid = things.filter((m) => { const mt = m.material; return mt && !(mt.needAlphaBlending?.() || mt.alpha < 1 || mt.opacityTexture || m.visibility < 1); });
  const ringKey = things.filter((m) => /pickupShape_\d+$|_ring$/.test(m.name)).map((m) => `${m.name}:${m.thinInstanceCount ?? 0}`).sort().join(' ');
  const seen = { things: things.length, solid: solid.length, rings: ringKey, names: [...new Set(things.map((m) => `${m.name.replace(/\d+/g, '#')}${m.skeleton ? '*' : ''}${solid.includes(m) ? '' : '~'}`))].slice(0, 60) };
  if (!window.__flat) {
    const Std = sc.materials.find((m) => m.getClassName?.() === 'StandardMaterial')?.constructor;
    if (!Std) return { seen, error: 'no StandardMaterial in the scene' };
    const flat = (name, r, g, b) => { const f = new Std(name, sc); f.disableLighting = true; f.emissiveColor.set(r, g, b); f.diffuseColor.set(0, 0, 0); f.specularColor.set(0, 0, 0); f.fogEnabled = false; return f; };
    window.__flat = { thing: flat('asb5-contrast-flat', 1, 0, 1), ring: flat('asb5-contrast-ring', 0, 1, 1), tag: flat('asb5-contrast-tag', 1, 1, 0) };
  }
  // A pickup's floor ring (pickupVisuals.ts: its batched shapes) and a flag base's ring; a fighter's tag.
  const paint = (m) => (/_tag$/.test(m.name) ? window.__flat.tag : /pickupShape_\d+$|_ring$/.test(m.name) ? window.__flat.ring : window.__flat.thing);
  for (const m of solid) await paint(m).forceCompilationAsync(m, { useInstances: !!(m.hasInstances || m.hasThinInstances) }).catch(() => {});
  // From here on nothing is awaited between the three pictures.
  const saved = things.map((m) => [m, m.material, m.isVisible]);
  const out = {};
  try {
    out.a = await grab([regions, true]);
    for (const m of solid) m.material = paint(m);
    // (What is see-through, a glow or a tag, is not part of an outline: off for this one.)
    for (const m of things) if (!solid.includes(m)) m.isVisible = false;
    out.m = await grab([null, true]);
    window.__stageShow = false;
    for (const m of things) m.isVisible = false;
    out.b = await grab([null, true]);
  } finally {
    for (const [m, mat, vis] of saved) { m.material = mat; m.isVisible = vis; }
    window.__stageShow = true;
    sc.useConstantAnimationDeltaTime = false;
  }
  return { seen, ...out };
}

// ---- The run: one page load per wall and hour ----
const web = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-web.pid, 'SIGTERM'); } catch {} });
await sleep(5000);
const T0 = Date.now();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const wall of WANT) for (const hour of HOURS) {
  const TAG = `c-${Q}-s${SEATS}-h${hour}-${wall}`;
  const log = (m) => console.log(`[${TAG} ${Math.round((Date.now() - T0) / 1000)} s] ${m}`);
  writeFileSync(CHUNK, chunkOf(stageDoc(wall, hour)));
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript((g) => { try { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp'); localStorage.setItem('tiletrigger.setup', '1'); } catch {} }, Q);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  try {
    await page.goto(`http://127.0.0.1:${PORT}/?test=1&seed=1&god=1&offline=asb5_jaded&gamemode=core.ctf&bots=5&seats=${SEATS}`);
    await page.waitForFunction((n) => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && (n < 2 || window.__couch?.seats?.[0]?.seat?.local?.alive), SEATS, { timeout: 300000, polling: 500 });
    const sim = (f, arg) => page.evaluate(([s, x]) => window.__sim.eval(s, x), [f.toString(), arg]);
    const keep = await page.evaluate(() => [window.__cs.slot, ...(window.__couch?.seats ?? []).map((s) => s.seat.slot)]);
    // Every bot is held from its first moment (no step, no shot: nothing may mark the wall before the pictures).
    const calm = (m, _me, keep) => { for (const c of m.slots) { if (!c || keep.includes(c.slot) || c.queue.held) continue; c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: 0, yaw: Math.PI, pitch: 0 }))); c.queue.held = true; c.queue.length = 0; } return 1; };
    for (let i = 0; i < 40; i++) { await sim(calm, keep); if (await sim((m, _me, keep) => ['embers', 'tide'].every((t) => m.slots.some((c) => c && !keep.includes(c.slot) && (c.bot || c.kind === 'bot') && c.alive && c.faction === t)), keep)) break; await sleep(500); }
    // One bot of each team stays, held (it takes no step and fires nothing of its own); the others leave.
    const info = await sim((m, _me, [keep, spots]) => {
      const fighters = {};
      for (const c of m.slots) {
        if (!c) continue;
        if (keep.includes(c.slot)) { c.invulnerable = true; continue; }
        const key = c.faction === 'embers' ? 'orange' : c.faction === 'tide' ? 'blue' : null;
        if (key && !(key in fighters) && (c.bot || c.kind === 'bot') && c.alive) {
          fighters[key] = c.slot; c.invulnerable = true;
          const at = spots[key];
          c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: 0, yaw: Math.PI, pitch: 0 })));
          c.queue.held = true;
          c.move = { ...c.move, pos: { x: at[0], y: 0, z: at[1] }, velY: 0, grounded: true };
        } else if (c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
      }
      return { fighters, looks: Object.fromEntries(Object.entries(fighters).map(([k, s]) => [k, m.slots[s].look])), mine: keep.map((s) => m.slots[s]?.faction), teams: (m.teams ?? []).map((t) => `${t.id} ${t.color}`), flags: (m.mode?.flags ?? []).map((f) => `${f.team} ${JSON.stringify(f.pos)}`), roster: m.slots.filter(Boolean).map((c) => `${c.slot}:${c.kind}:${c.faction}:${c.alive ? 'alive' : 'dead'}`) };
    }, [keep, { orange: [THINGS.orange.x, THINGS.orange.z], blue: [THINGS.blue.x, THINGS.blue.z] }]);
    log(`stage ${JSON.stringify(info)}`);
    const slots = Object.values(info.fighters);
    // (Kept where they stand: a bot's own steps are taken from it above; its place is set again ten times a second.)
    await page.evaluate(([fighters, spots]) => {
      const set = () => window.__sim.eval(((m, _me, x) => { for (const [k, s] of Object.entries(x.fighters)) { const c = m.slots[s]; if (!c) continue; c.move = { ...c.move, pos: { x: x.spots[k][0], y: 0, z: x.spots[k][1] }, velY: 0, grounded: true }; c.health = 100; c.queue.yaw = Math.PI; } return 1; }).toString(), { fighters, spots });
      window.__stageHold = setInterval(() => void set(), 100);
      return set();
    }, [info.fighters, { orange: [THINGS.orange.x, THINGS.orange.z], blue: [THINGS.blue.x, THINGS.blue.z] }]);
    await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 300000, polling: 500 }).catch(() => log('warm-up not done in 5 min'));
    await page.evaluate(([q, slots]) => {
      const v = window.__cs.view;
      v.setWeather?.({ fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 }, q);
      window.__stageShow = true;
      // The first-person weapon and the players' own bodies are hidden; the two fighters are drawn as the game draws them.
      v.scene.onBeforeRenderObservable.add(() => {
        const own = new Set();
        for (const s of slots) { const av = v.avatars?.get?.(s); if (av) for (const m of av.root.getChildMeshes(false)) own.add(m); }
        for (const m of v.scene.meshes) if (m.skeleton && m.isVisible && !own.has(m)) m.isVisible = false;
        if (!window.__stageShow) for (const m of own) m.isVisible = false;
        for (const cam of v.scene.cameras) for (const m of cam.getChildMeshes(false)) if (m.isVisible) m.isVisible = false;
      });
    }, [Q, slots]);
    const shots = [];
    for (const look of LOOKS) for (const s of look === 'own' ? [...SHOTS, { ...SHOTS[0], name: 'west-6-late' }] : SHOTS.filter((x) => x.name !== 'east-6')) {
      if (look !== 'own') { await sim((m, _me, [slots, look]) => { for (const sl of slots) m.swapLook(m.slots[sl], look); return 1; }, [slots, look]); await sleep(1500); }
      const NAME = look === 'own' ? s.name : `${s.name}-${look.replace(/^core\./, '')}`;
      for (let i = 0; i < SEATS; i++) await page.evaluate(new Function(`return (${SRC.place})`)(), [i, { pos: s.pos, ...aim(s) }]);
      await sleep(800);
      await page.evaluate(new Function(`return (${SRC.settle})`)(), false);
      let r = null;
      // (Bodies and pickup models may still be loading: until both fighters' bodies are drawn and nothing new comes.)
      // The first picture of a load also waits for the pickups' floor rings: four looks alike (on High the rifle's
      // ring came later than the rest).
      let last = -1, lastRings = null, same = 0;
      const first = shots.length === 0;
      for (let i = 0; i < 40; i++) {
        r = await page.evaluate(pageStage, [slots, REGS, SRC.grab]);
        const bodies = (r.seen?.names ?? []).filter((n) => n.includes('*')).length;
        same = r.seen?.rings === lastRings ? same + 1 : 0; lastRings = r.seen?.rings;
        if (r.a && bodies >= 2 && (r.seen.things === last || i >= 5) && (!first || same >= 3 || i >= 25)) break;
        last = r.seen?.things ?? -1;
        await sleep(700);
      }
      if (!r.a) { log(`${NAME}: no picture ${JSON.stringify(r).slice(0, 300)}`); continue; }
      for (const x of ['a', 'm', 'b']) writeFileSync(`${OUT}/${TAG}-${NAME}-${x}.png`, Buffer.from(r[x].png, 'base64'));
      writeFileSync(`${OUT}/${TAG}-${NAME}.json`, JSON.stringify({ tag: TAG, quality: Q, seats: SEATS, hour, wall, paint: WALLS[wall], shot: NAME, look, looks: look === 'own' ? info.looks : { orange: look, blue: look }, dist: s.name.includes('18') ? 18 : 6, things: THINGS, seen: r.seen, info, ...r.a.meta }));
      shots.push({ shot: NAME, seen: r.seen });
      log(`${NAME} ${JSON.stringify(r.seen).slice(0, 700)}`);
    }
    const prog = await page.evaluate(() => ({ exposure: window.__cs.view.scene.imageProcessingConfiguration.exposure, reduceFlashing: (() => { try { return localStorage.getItem('tiletrigger.reduceFlashing'); } catch { return 'unread'; } })() }));
    log(`done ${JSON.stringify(prog)}`);
  } catch (e) { console.log(`[${TAG}] failed: ${String(e).slice(0, 400)}`); }
  await ctx.close();
}
await browser.close();
process.exit(0);
