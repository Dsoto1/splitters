/**
 * Why bots fall out of the world (measuring only): a bot TDM, and for every fall-out the bot's last take-off (the tick
 * it left the ground): where, what it was doing, a dodge, a parkour link, a jump pad under it, a throw just before,
 * and a floor that gives way (crumble, trapdoor) under it: whether it had just gone. Also the bot-ticks spent standing on
 * such floors, by what the bots were doing.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/walkoffs.ts [map id, default void_yard] [--seeds=1,2,3,4] [--cap=minutes]
 */
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../../packages/shared/src/index.ts';
import { BOT_SWITCHES, Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';

await Promise.all([initPhysics(), initNavigation()]);
for (const k of (process.env.BOT_OFF ?? '').split(',')) if (k in BOT_SWITCHES) (BOT_SWITCHES as Record<string, boolean>)[k] = false;
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const seeds = opt('seeds', '1,2,3,4').split(',').map(Number);
const capMin = Number(opt('cap', '8'));
const mapId = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'void_yard';
const loaded = loadMap(readFileSync(new URL(`../../maps/${mapId}.json`, import.meta.url), 'utf8')) as Any;
const map = loaded.map;
const r1 = (n: number) => Math.round(n * 10) / 10;
const all: Any[] = [];
for (const seed of seeds) {
  const setup = normalizeSetup({ map: mapId, mode: (playableModes(map).includes('core.tdm') ? 'core.tdm' : 'core.deathmatch') as Any, bots: 11, scoreAuto: true, timeAuto: true }, playableModes(map))!;
  const { rules, fill } = rulesFromSetup(setup, map);
  const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer();
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const pads = m.pads as Any[];
  const lastThrow = new Map<number, { tick: number; cone: boolean }>();
  let cone = false;
  const coneBlast = m.coneBlast.bind(m);
  m.coneBlast = (...a: Any[]) => { cone = true; coneBlast(...a); cone = false; };
  const throwBy = m.throwBy.bind(m);
  m.throwBy = (c: Any, v: Any) => { lastThrow.set(c.slot, { tick: m.tick, cone }); throwBy(c, v); };
  // Each bot's last input (its move in world terms), and during a flight the sum of its moves along and against the push.
  const wish = (i: Any) => { const sn = Math.sin(i.yaw), cs = Math.cos(i.yaw); return { x: sn * i.forward + cs * i.right, z: cs * i.forward - sn * i.right }; };
  const lastIn = new Map<number, Any>();
  const why = new Map<number, string>(); const starts: Record<string, number> = {};
  for (const c of m.combatants()) if (c.bot) { const th = c.bot.think.bind(c.bot); c.bot.think = (v: Any) => { const b = c.bot as Any, was = b.dodge, plan = b.throwPlan; const i = th(v); if (b.dodge && b.dodge !== was) { why.set(c.slot, plan?.clear && !b.throwPlan ? `own ${plan.kind ?? plan.weapon ?? 'throw'}` : 'other'); starts[why.get(c.slot)!] = (starts[why.get(c.slot)!] ?? 0) + 1; } if (i) lastIn.set(c.slot, i); return i; }; }
  // Floors that give way (crumble, trapdoor): when each last went, to tell a fall through one from a walk off an edge.
  const sc = m.scenario as Any;
  const floors = [...sc.destructibles.values()].filter((d: Any) => d.block && (d.block.e.behaviour === 'crumble' || d.block.e.behaviour === 'trapdoor'));
  const goneAt = new Map<Any, number>();
  const wasAlive = new Map<Any, boolean>(floors.map((d: Any) => [d, d.alive]));
  const under = (p: Any) => floors.find((d: Any) => { const b = d.b.box; return Math.abs(p.x - b.center.x) < b.half.x + 0.4 && Math.abs(p.z - b.center.z) < b.half.z + 0.4 && Math.abs(p.y - (b.center.y + b.half.y)) < 0.6; });
  const onFloorSince = new Map<number, number>();
  const floorTicks = { total: 0, byDoing: {} as Record<string, number> };
  const state = new Map<number, { grounded: boolean; takeoff: Any; spawnTick: number; padTick?: number; padLand?: Any }>();
  const falls: Any[] = [];
  const fallKill = m.fallKill.bind(m);
  m.fallKill = (c: Any) => {
    const s = state.get(c.slot);
    falls.push({ seed, tick: m.tick, slot: c.slot, sinceSpawn: s ? (m.tick - s.spawnTick) / TICK_RATE : null, ...(s?.takeoff ?? { takeoff: 'none' }) });
    fallKill(c);
  };
  // Hard landings (trackFall's damage): on ground below, not out of the world. `hurt`: health lost; `died`.
  const damage = m.damage.bind(m);
  m.damage = (c: Any, amount: number, by: Any, weapon: string, ...rest: Any[]) => {
    const was = c.alive, h = c.health + c.armor;
    damage(c, amount, by, weapon, ...rest);
    if (weapon !== 'core.fall' || !c.bot || !was) return;
    const s = state.get(c.slot);
    falls.push({ seed, tick: m.tick, slot: c.slot, landed: true, hurt: r1(c.alive ? h - c.health - c.armor : h), died: !c.alive, ...(s?.takeoff ?? { takeoff: 'none' }) });
  };
  let kills = 0, aliveTicks = 0, own = 0;
  for (let t = 0; t < capMin * 60 * TICK_RATE; t++) {
    for (const e of match.step() as Any[]) { if (e.e === 'kill' && e.killer === e.victim) own++; if (e.e === 'kill' && e.killer !== null && e.killer !== e.victim) kills++; }
    for (const d of floors) { if (wasAlive.get(d) && !d.alive) goneAt.set(d, m.tick); wasAlive.set(d, d.alive); }
    for (const c of m.combatants()) {
      if (!c.bot) continue;
      let s = state.get(c.slot);
      if (c.alive) aliveTicks++;
      if (!s || !c.alive) { state.set(c.slot, (s = { grounded: true, takeoff: null, spawnTick: m.tick })); if (!c.alive) continue; }
      const g = !!c.move.grounded;
      if (floors.length && g) {
        const f = under(c.move.pos);
        if (f && f.alive) { if (!onFloorSince.has(c.slot)) onFloorSince.set(c.slot, m.tick); floorTicks.total++; const dn = (c.bot as Any).doing; floorTicks.byDoing[dn] = (floorTicks.byDoing[dn] ?? 0) + 1; }
        else onFloorSince.delete(c.slot);
      }
      if (s.grounded && !g) {
        const b = c.bot as Any;
        const p = c.move.pos;
        const pad = pads.findIndex((q) => Math.hypot(p.x - q.pos.x, p.z - q.pos.z) < 1.6 && Math.abs(p.y - q.pos.y) < 1.2);
        const th = lastThrow.get(c.slot);
        s.takeoff = {
          at: [r1(p.x), r1(p.y), r1(p.z)], doing: b.doing, velY: r1(c.move.velY), push: r1(Math.hypot(c.move.vx ?? 0, c.move.vz ?? 0)),
          dodge: !!(b.dodge && b.dodge.until > m.tick), why: b.dodge && b.dodge.until > m.tick ? why.get(c.slot) : null, link: b.link?.l?.kind ?? null, escape: !!b.escape, pad,
          thrown: th && m.tick - th.tick <= TICK_RATE ? (th.cone ? 'cone' : 'blast') : null, tick0: m.tick,
          sincePad: s.padTick !== undefined ? r1((m.tick - s.padTick) / TICK_RATE) : null, padLand: s.padLand ?? null,
          floor: (() => { if (!floors.length) return null; const f = floors.find((d: Any) => { const bx = d.b.box; return Math.abs(p.x - bx.center.x) < bx.half.x + 0.6 && Math.abs(p.z - bx.center.z) < bx.half.z + 0.6 && Math.abs(p.y - (bx.center.y + bx.half.y)) < 0.8; }); if (!f) return null; const ga = goneAt.get(f); return { kind: f.block.e.behaviour, gone: !f.alive, goneAgo: ga !== undefined ? m.tick - ga : null, speed: r1(Math.hypot(c.move.vx ?? 0, c.move.vz ?? 0)) }; })(),
          target: b.targetSlot ?? null, sprint: !!c.move.sprint,
          prev: b.pathIndex > 0 && b.path?.[b.pathIndex - 1] ? [r1(b.path[b.pathIndex - 1].x), r1(b.path[b.pathIndex - 1].y), r1(b.path[b.pathIndex - 1].z)] : null,
          padDist: r1(Math.min(...pads.map((q) => Math.hypot(p.x - q.pos.x, p.z - q.pos.z) + (Math.abs(p.y - q.pos.y) > 1.2 ? 99 : 0)))),
          path: b.path?.length ?? 0, pathIndex: b.pathIndex,
          next: b.path?.[b.pathIndex] ? [r1(b.path[b.pathIndex].x), r1(b.path[b.pathIndex].y), r1(b.path[b.pathIndex].z)] : null,
          onMesh: (() => { const q = m.nav.closestPoint({ x: p.x, y: p.y + 0.5, z: p.z }, { x: 0.3, y: 1.2, z: 0.3 }); return q ? r1(Math.hypot(q.x - p.x, q.z - p.z)) : null; })(),
          lastWish: (() => { const i = lastIn.get(c.slot); if (!i) return null; const w = wish(i); return [r1(w.x), r1(w.z)]; })(),
          dir: (() => { const h = Math.hypot(c.move.vx ?? 0, c.move.vz ?? 0); if (h > 1) return { x: (c.move.vx ?? 0) / h, z: (c.move.vz ?? 0) / h }; const i = lastIn.get(c.slot); const w = i ? wish(i) : { x: 0, z: 0 }; const l = Math.hypot(w.x, w.z) || 1; return { x: w.x / l, z: w.z / l }; })(),
        };
      }
      if (!g && s.takeoff && s.takeoff.tick0 !== undefined && m.tick - s.takeoff.tick0 < 3 * TICK_RATE) {
        const i = lastIn.get(c.slot);
        if (i) { const w = wish(i); const d = s.takeoff.dir; s.takeoff.along = (s.takeoff.along ?? 0) + (w.x * d.x + w.z * d.z) / TICK_RATE; s.takeoff.moved = (s.takeoff.moved ?? 0) + Math.hypot(w.x, w.z) / TICK_RATE; }
      }
      if (!s.grounded && g && s.takeoff && s.takeoff.pad >= 0 && s.takeoff.tick0 === s.padTick) s.padLand = [r1(c.move.pos.x), r1(c.move.pos.y), r1(c.move.pos.z)];
      if (s.grounded && !g && s.takeoff?.pad >= 0) { s.padTick = m.tick; s.padLand = null; s.takeoff.tick0 = m.tick; }
      s.grounded = g;
    }
  }
  if (floors.length) console.error(`seed ${seed}: bot-ticks on floors that give way`, floorTicks.total, JSON.stringify(floorTicks.byDoing));
  // How the bots got on: kills by someone (not falls or suicides), deaths, and being stuck (brain.ts counters).
  const bots = m.combatants().filter((c: Any) => c.bot);
  const sum = (k: string) => bots.reduce((a: number, c: Any) => a + (c.bot[k] ?? 0), 0);
  console.error(`seed ${seed}: bots ${bots.length}, kills ${kills} (${(kills / bots.length).toFixed(2)} a bot), deaths ${sum('deaths') || 'n/a'}, fall-outs ${falls.length}, stuck ${sum('stuckCount')}, stuck loops ${sum('stuckLoops')}, route failures ${sum('pathFailures')} of ${sum('pathSearches')} searches`);
  console.error('DODGES', JSON.stringify(starts));
  console.error('ROW ' + JSON.stringify({ seed, bots: bots.length, kills, own, aliveMin: aliveTicks / TICK_RATE / 60, falls: falls.length, stuck: sum('stuckCount'), loops: sum('stuckLoops') }));
  for (const f of falls) f.air = r1((f.tick - (f.tick0 ?? f.tick)) / TICK_RATE);
  all.push(...falls);
  console.error(`seed ${seed}: ${falls.length} fall-outs`);
}
const count = (k: (f: Any) => string) => { const o: Record<string, number> = {}; for (const f of all) o[k(f)] = (o[k(f)] ?? 0) + 1; return Object.entries(o).sort((a, b) => b[1] - a[1]); };
console.log('total', all.length, 'per match', (all.length / seeds.length).toFixed(1));
console.log('cause', count((f) => f.thrown ? `thrown:${f.thrown}` : f.pad >= 0 ? `pad:${f.pad}` : f.link ? `link:${f.link}` : f.dodge ? 'dodge' : f.velY > 2 ? 'jump' : 'walked off'));
console.log('doing', count((f) => f.doing));
console.log('pad', count((f) => String(f.pad)));
console.log('takeoff cell (5 m)', count((f) => f.at ? `${Math.round(f.at[0] / 5) * 5},${Math.round(f.at[1])},${Math.round(f.at[2] / 5) * 5}` : 'none').slice(0, 15));
if (process.argv.includes('--dump')) for (const f of all) console.log(JSON.stringify(f));
