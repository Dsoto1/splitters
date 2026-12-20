/**
 * AS-B2 remaining items (lead's task 3, 2026-12-21): (a) the warning a player gets from each existing NPC role's attack,
 * and whether the existing counters work. Headless; observations to $ASB2_OUT. Study branch proto/as-b2: never merges.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, NPC_ROLE_SPECS, TICK_RATE, getWeapon, weaponCode, initPhysics, rulesForMode, type EncounterEntity, type MapDocument, type MatchRules } from '../../src/index.ts';
import { Match, initNavigation, type Combatant } from '../../src/match.ts';
import { makeMap } from '../helpers.ts';
import { Driver, loaded } from '../kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const sec = (s: number) => Math.round(s * TICK_RATE);
const OUT = process.env.ASB2_OUT;
const log = (...a: unknown[]) => { if (OUT) appendFileSync(OUT, `AS-B2 ${a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}\n`); };
const ROLES = Object.keys(NPC_ROLE_SPECS) as (keyof typeof NPC_ROLE_SPECS)[];

/** A 5 × 1 row of 8 m rooms (x = 0..32), open end to end: 25 m of clear floor along x. */
function lane(role: string, at: number, rooms = 5): MapDocument {
  const tiles = [];
  for (let x = 0; x < rooms; x++) tiles.push({ id: `room_${x}`, tile: 'core.room', x, y: 0, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  map.entities.push({ id: 'enc_tell', kind: 'encounter', position: [at, 0, 0], yaw: -Math.PI / 2, faction: 'syndicate', roster: { trooper: 0, gunner: 0, heavy: 0, [role]: 1 }, activeCap: 1, reinforcements: 0, perPlayer: 0, respawnSeconds: 4, radius: 1, order: 'attack', orderTarget: null, startActive: true, difficulty: 'normal' } as EncounterEntity);
  return map;
}

type Ev = { e: string; s?: number; [k: string]: unknown };

/**
 * One NPC of `role` faces the player `dist` m away. The player stands (or strafes, or backs away) and is kept alive.
 * Returns the NPC's attack events and the player's damage, with times.
 */
function trial(role: string, dist: number, how: 'stand' | 'strafe' | 'back', seconds = 15, seed = 7, staggerEvery = 0) {
  // Backing away: the NPC at the lane's west end, the player `dist` east of it with 50 m of lane behind them.
  const back = how === 'back';
  const map = back ? lane(role, 0, 9) : lane(role, dist);
  const match = new Match(loaded(map), { ...rulesForMode(loaded(map), 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules, seed);
  const me = match.addHuman('me')!;
  const d = new Driver(match, me);
  // Yaw -π/2 faces west (toward the NPC in the other trials); forward -1 then walks east, away from it.
  d.place(back ? dist : 0, 0, 0, -Math.PI / 2);
  const attacks: { t: number; e: string }[] = [];
  const hurts: { t: number; n: number }[] = [];
  let npc: Combatant | undefined;
  let closest = Infinity;
  let spawnT: number | null = null;
  const seen = new Set<number>();
  const flights: number[] = [];
  let lastProj = -1;
  const stg = (match as unknown as { stagger(v: Combatant, p: number, d: { x: number; y: number; z: number }, s: number): void }).stagger.bind(match);
  for (let k = 0; k < sec(seconds); k++) {
    const before = me.health;
    const right = how === 'strafe' ? (Math.floor(k / sec(0.8)) % 2 ? 1 : -1) : 0;
    const forward = how === 'back' ? -1 : 0;
    { const p = me.move.pos; if (Math.abs(p.z) > 3) me.move.pos.z = Math.sign(p.z) * 3; }
    d.input({ right, forward, yaw: me.yaw });
    npc ??= [...match.npcs.values()][0];
    const t = +(match.tick / TICK_RATE).toFixed(2);
    if (npc && spawnT === null) spawnT = t;
    for (const ev of d.events.splice(0) as Ev[]) if (npc && ev.s === npc.slot && ['shot', 'melee', 'throw', 'arc', 'wave'].includes(ev.e)) attacks.push({ t, e: ev.e });
    for (const pr of (match as unknown as { projectiles: { id: number; by: Combatant }[] }).projectiles) if (npc && pr.by === npc && !seen.has(pr.id)) { seen.add(pr.id); attacks.push({ t, e: 'proj' }); lastProj = t; }
    if (me.health < before) { hurts.push({ t, n: before - me.health }); if (lastProj >= 0) flights.push(+(t - lastProj).toFixed(2)); }
    if (npc && staggerEvery && k % sec(staggerEvery) === 0 && npc.alive) { const dx = npc.move.pos.x - me.move.pos.x, dz = npc.move.pos.z - me.move.pos.z, l = Math.hypot(dx, dz) || 1; stg(npc, 1, { x: dx / l, y: 0, z: dz / l }, 1); }
    if (!me.alive) { hurts.push({ t, n: -1 }); break; }
    me.health = me.maxHealth ?? 100;
    if (npc) closest = Math.min(closest, Math.hypot(npc.move.pos.x - me.move.pos.x, npc.move.pos.z - me.move.pos.z));
  }
  const ammo = npc ? [...npc.weapons.values()].map((w) => `${w.def.id}:${w.mag}/${w.reserve}`) : [];
  return { spawnT, flights, ammo, attacks, hurts, weapon: npc ? [...npc.weapons.values()].map((w) => w.def.id) : [], closest: +closest.toFixed(1), playerX: +me.move.pos.x.toFixed(1) };
}

describe('AS-B2 task 3 (a) · telegraphed attacks', () => {
  it('T1 each role at 10 and 25 m: first attack, first hit, the gap between them, and hits standing vs strafing', () => {
    for (const role of ROLES) {
      for (const dist of [10, 25]) {
        const st = trial(role, dist, 'stand');
        const sf = trial(role, dist, 'strafe');
        const firstA = st.attacks[0]?.t ?? null;
        const firstH = st.hurts[0]?.t ?? null;
        log('T1', { role, dist, weapon: st.weapon.join(','), spawnT: st.spawnT, flightMedian: st.flights.length ? st.flights.sort((a, b) => a - b)[st.flights.length >> 1] : null, ammoEnd: st.ammo, firstAttack: firstA, firstHit: firstH, attackToHit: firstA !== null && firstH !== null ? +(firstH - firstA).toFixed(2) : null, attacks15s: st.attacks.length, hits15s: st.hurts.length, dmg15s: st.hurts.reduce((a, h) => a + Math.max(0, h.n), 0), strafe: { attacks: sf.attacks.length, hits: sf.hurts.length, dmg: sf.hurts.reduce((a, h) => a + Math.max(0, h.n), 0) }, closest: st.closest, kinds: [...new Set(st.attacks.map((a) => a.e))] });
      }
    }
    expect(ROLES.length).toBeGreaterThan(10);
  });

  it('T2 melee roles: backing away at full speed (range) and a full-power stagger every 0.7 s against standing', () => {
    for (const role of ROLES.filter((r) => (NPC_ROLE_SPECS as Record<string, { weapon: string }>)[r]!.weapon === 'core.knife')) {
      const st = trial(role, 10, 'stand');
      const bk = trial(role, 10, 'back', 6);
      const sg = trial(role, 10, 'stand', 15, 7, 0.7);
      log('T2', { role, speed: (NPC_ROLE_SPECS as Record<string, { speed: number }>)[role]!.speed, stand: { firstHit: st.hurts[0]?.t ?? null, hits: st.hurts.length }, backing6s: { firstHit: bk.hurts[0]?.t ?? null, hits: bk.hurts.length, playerEndX: bk.playerX, closest: bk.closest }, staggered: { firstHit: sg.hurts[0]?.t ?? null, hits: sg.hurts.length } });
    }
  });

  it('T3 a short-range gun at a stand-off: the Pirate NPC (Sawed-Off) and a Player Bot given only the Sawed-Off or Shotgun', () => {
    for (const gun of ['core.sawed_off', 'core.shotgun']) {
      for (const dist of [10, 25]) {
        const map = lane('trooper', 300);
        map.entities = map.entities.filter((e) => e.kind !== 'encounter');
        const match = new Match(loaded(map), { ...rulesForMode(loaded(map), 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules, 7);
        const me = match.addHuman('me')!;
        const bot = match.addBot('b', CORE_BOT_PROFILES[0]!)!;
        const d = new Driver(match, me);
        let shots = 0, hits = 0, closest = Infinity;
        for (let k = 0; k < sec(15); k++) {
          if (k < 2 || !bot.alive) { d.place(0, 0, 0); bot.move = { pos: { x: dist, y: 0, z: 0 }, velY: 0, grounded: true }; const def = getWeapon(gun)!; bot.weapons.clear(); bot.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 }); bot.current = weaponCode(def); }
          const before = me.health;
          d.input();
          for (const ev of d.events.splice(0) as Ev[]) if (ev.e === 'shot' && ev.s === bot.slot) shots++;
          if (me.health < before) hits++;
          me.health = me.maxHealth ?? 100;
          closest = Math.min(closest, Math.hypot(bot.move.pos.x - me.move.pos.x, bot.move.pos.z - me.move.pos.z));
        }
        log('T3 player bot', { gun, dist, shots, hits, closest: +closest.toFixed(1) });
      }
    }
  });

  it('T4 a champion\'s gun on today\'s NPC brain (as a new role in content would give it): spear, Lumen, net, railgun, crossbow', () => {
    for (const gun of ['core.spear', 'core.lumen', 'core.net_scattergun', 'core.railgun', 'core.crossbow']) {
      for (const dist of [10, 25]) {
        const map = lane('trooper', dist);
        const match = new Match(loaded(map), { ...rulesForMode(loaded(map), 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules, 7);
        const me = match.addHuman('me')!;
        const d = new Driver(match, me);
        d.place(0, 0, 0);
        let armed = false, attacks = 0, hits = 0, kinds = new Set<string>(), closest = Infinity;
        const seen = new Set<number>();
        for (let k = 0; k < sec(15); k++) {
          const npc = [...match.npcs.values()][0];
          if (npc && !armed) { const def = getWeapon(gun)!; npc.weapons.clear(); npc.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.max ?? 0 }); npc.current = weaponCode(def); armed = true; }
          const before = me.health;
          d.input();
          for (const ev of d.events.splice(0) as Ev[]) if (npc && ev.s === npc.slot && ['shot', 'melee', 'throw', 'arc'].includes(ev.e)) { attacks++; kinds.add(ev.e); }
          for (const pr of (match as unknown as { projectiles: { id: number; by: Combatant }[] }).projectiles) if (npc && pr.by === npc && !seen.has(pr.id)) { seen.add(pr.id); attacks++; kinds.add('proj'); }
          if (me.health < before) hits++;
          me.health = me.maxHealth ?? 100;
          if (npc) closest = Math.min(closest, Math.hypot(npc.move.pos.x - me.move.pos.x, npc.move.pos.z - me.move.pos.z));
        }
        log('T4 npc with', { gun, dist, attacks, hits, kinds: [...kinds], closest: +closest.toFixed(1) });
      }
    }
  });

  it('T5 NPC-COVER-RANGE with a moving player: strafing, and walking to and fro along the lane', () => {
    for (const role of ['pirate', 'gunner', 'boglurker']) {
      for (const dist of [10, 25]) {
        const sf = trial(role, dist, 'strafe');
        log('T5 strafe', { role, dist, attacks: sf.attacks.length, hits: sf.hurts.length, closest: sf.closest });
      }
    }
  });

  it('T6 NPC-COVER-RANGE in a real encounter: m4_outpost (co-op, as on main, read only), 4 Player Bots on the player side', () => {
    const map = JSON.parse(readFileSync(new URL('../../../../maps/m4_outpost.json', import.meta.url), 'utf8')) as MapDocument;
    for (const seed of [1, 2, 3]) {
      const match = new Match(loaded(map), { ...rulesForMode(loaded(map), 'core.coop'), timeLimitSeconds: 0 } as MatchRules, seed);
      const me = match.addHuman('observer')!;
      for (let i = 0; i < 4; i++) match.addBot(`ally${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!);
      const d = new Driver(match, me);
      const per = new Map<number, { role: string; alive: number; engaged: number; outOfRangeCover: number; shots: number }>();
      for (let k = 0; k < sec(240); k++) {
        me.health = me.maxHealth ?? 100;
        me.move = { pos: { x: -60, y: 0, z: -60 }, velY: 0, grounded: true };
        d.input();
        for (const ev of d.events.splice(0) as Ev[]) if (ev.e === 'shot' && ev.s !== undefined && per.has(ev.s)) per.get(ev.s)!.shots++;
        const hostiles = match.combatants().filter((c) => c.alive && c !== me);
        for (const n of match.npcs.values()) {
          const role = n.npc?.role as string | undefined;
          if (!role || role === 'trooper' && false) continue;
          if (n.faction !== 'syndicate') continue;
          const r = per.get(n.slot) ?? { role: role!, alive: 0, engaged: 0, outOfRangeCover: 0, shots: 0 };
          per.set(n.slot, r);
          if (!n.alive) continue;
          r.alive++;
          const near = Math.min(...hostiles.map((h) => Math.hypot(h.move.pos.x - n.move.pos.x, h.move.pos.z - n.move.pos.z)));
          const hi = [...n.weapons.values()][0]?.def.botRange?.[1] ?? 99;
          const state = (n.bot as unknown as { state?: string })?.state;
          if (near < 30) r.engaged++;
          if (near < 30 && near > hi + 2 && state === 'cover') r.outOfRangeCover++;
        }
      }
      const byRole: Record<string, { n: number; aliveS: number; engagedS: number; outOfRangeCoverS: number; shots: number }> = {};
      for (const r of per.values()) {
        const b = (byRole[r.role] ??= { n: 0, aliveS: 0, engagedS: 0, outOfRangeCoverS: 0, shots: 0 });
        b.n++; b.aliveS += r.alive / TICK_RATE; b.engagedS += r.engaged / TICK_RATE; b.outOfRangeCoverS += r.outOfRangeCover / TICK_RATE; b.shots += r.shots;
      }
      for (const b of Object.values(byRole)) for (const k of ['aliveS', 'engagedS', 'outOfRangeCoverS'] as const) b[k] = +b[k].toFixed(1);
      log('T6 m4_outpost', { seed, phase: match.phase, byRole });
    }
  }, 600_000);
});
