/**
 * AS-B3 study, one temporary effect end to end (Ancient Suns, lane B; docs/ancient-suns/AS-B3-kit.md, "Temporary
 * effect"): the Cyclops's goo (core.goo_gun, status slow 2.5 s), as an existing NPC inflicts it. Its tell, its counter,
 * its expiry and its reset. Observations to $ASB3_OUT. Study branch proto/as-b3: never merges.
 */
import { appendFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_COOP_RULES, TICK_RATE, getWeapon, initPhysics, type EncounterEntity, type MapDocument } from '../../src/index.ts';
import { Match, initNavigation, type Combatant } from '../../src/match.ts';
import { makeMap } from '../helpers.ts';
import { Driver, loaded } from '../kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const sec = (s: number) => Math.round(s * TICK_RATE);
const OUT = process.env.ASB3_OUT;
const log = (...a: unknown[]) => { if (OUT) appendFileSync(OUT, `AS-B3 ${a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}\n`); };

/** A long hall of 8 m rooms along +Z (z = 0 … 40), closed at its sides by the room walls. */
function hall(enc: Partial<EncounterEntity>): MapDocument {
  const tiles = [];
  for (let z = 0; z < 6; z++) tiles.push({ id: `room_${z}`, tile: 'core.room', x: 0, y: z, z: 0, rotation: 0 });
  const map = makeMap(tiles, [[0, 0, 0]]);
  map.entities.push({
    id: 'enc_cyc', kind: 'encounter', position: [0, 0, 30], yaw: Math.PI, faction: 'syndicate',
    roster: { trooper: 0, gunner: 0, heavy: 0, cyclops: 1 }, activeCap: 1, reinforcements: 0, perPlayer: 0, respawnSeconds: 4, radius: 1,
    order: 'hold', orderTarget: null, startActive: true, difficulty: 'normal', ...enc,
  } as EncounterEntity);
  return map;
}

function begin(map: MapDocument): Driver {
  const match = new Match(loaded(map), DEFAULT_COOP_RULES, 4);
  const me = match.addHuman('me')!;
  const d = new Driver(match, me);
  d.run(2);
  return d;
}
type Status = (c: Combatant, st: { kind: 'slow'; seconds: number }, by: Combatant | null, w: string) => void;
const statusOf = (m: Match): Status => (m as unknown as { applyStatus: Status }).applyStatus.bind(m);
const cyclops = (m: Match) => [...m.npcs.values()].find((c) => c.alive && c.npc?.role === 'cyclops');

describe('AS-B3 · a temporary effect: the Cyclops\'s goo', () => {
  it('E1 tell and counter: how much of the time a player is slowed, standing or strafing, at 10 m and 25 m', () => {
    const goo = getWeapon('core.goo_gun');
    const rows: Record<string, unknown> = {};
    for (const dist of [10, 25]) {
      for (const how of ['stand', 'strafe'] as const) {
        const d = begin(hall({}));
        d.run(sec(1));
        const cy = cyclops(d.match)!;
        let slowed = 0;
        let longest = 0;
        let run = 0;
        let firstSlow = -1;
        let hp0 = d.me.health;
        const total = sec(30);
        for (let t = 0; t < total; t++) {
          // Pin the Cyclops; the player stands `dist` in front (strafing: 1.5 s each way across the hall).
          cy.move = { ...cy.move, pos: { x: 0, y: cy.move.pos.y, z: 30 }, velY: 0, grounded: true };
          if (how === 'stand') d.place(0, 0, 30 - dist, 0);
          const right = how === 'strafe' ? (Math.floor(t / sec(1.5)) % 2 === 0 ? 1 : -1) : 0;
          if (how === 'strafe' && t === 0) d.place(0, 0, 30 - dist, 0);
          if (how === 'strafe') d.me.move.pos.z = 30 - dist;
          d.me.health = d.me.maxHealth ?? 100;
          d.input({ right, yaw: 0 });
          if (d.me.slowTicks > 0) { slowed++; run++; longest = Math.max(longest, run); if (firstSlow < 0) firstSlow = t; } else run = 0;
        }
        void hp0;
        rows[`${dist} m ${how}`] = { slowedPct: Math.round((100 * slowed) / total), longestSlowedS: +(longest / TICK_RATE).toFixed(1), firstSlowS: firstSlow < 0 ? null : +(firstSlow / TICK_RATE).toFixed(1) };
      }
    }
    log('E1 goo', { projectile: { speed: goo.projectile?.speed, gravity: goo.projectile?.gravity }, rows });
    expect(Object.keys(rows)).toHaveLength(4);
  });

  it('E2 expiry: 2.5 s; a second hit refreshes to a full 2.5 s from then (it never stacks); speed 0.55 while slowed', () => {
    const d = begin(hall({ startActive: false }));
    const put = statusOf(d.match);
    put(d.me, { kind: 'slow', seconds: 2.5 }, null, 'core.goo_gun');
    const first = d.me.slowTicks;
    d.run(sec(1));
    put(d.me, { kind: 'slow', seconds: 2.5 }, null, 'core.goo_gun');
    let ended = -1;
    const from = d.match.tick;
    for (let t = 0; t < sec(5) && ended < 0; t++) { d.input(); if (d.me.slowTicks === 0) ended = d.match.tick - from; }
    // Speed while slowed: walk 1 s slowed, then 1 s clear.
    const walk = () => { const z0 = d.me.move.pos.z; d.run(sec(1), { forward: 1, yaw: 0 }); return d.me.move.pos.z - z0; };
    d.place(0, 0, 2, 0);
    d.run(5);
    const clear = walk();
    d.place(0, 0, 2, 0);
    put(d.me, { kind: 'slow', seconds: 2.5 }, null, 'core.goo_gun');
    const slow = walk();
    log('E2', { firstTicks: first, endsAfterRefreshS: +(ended / TICK_RATE).toFixed(2), walk1sClear: +clear.toFixed(2), walk1sSlowed: +slow.toFixed(2), ratio: +(slow / clear).toFixed(2) });
    expect(first).toBe(sec(2.5));
    expect(ended / TICK_RATE).toBeCloseTo(2.5, 1);
  });

  it('E3 reset: dying while slowed clears it at the respawn; the effect follows nobody across lives', () => {
    const d = begin(hall({ startActive: false }));
    statusOf(d.match)(d.me, { kind: 'slow', seconds: 2.5 }, null, 'core.goo_gun');
    const dmg = (d.match as unknown as { damage(v: Combatant, a: number, k: null, w: string): void }).damage.bind(d.match);
    dmg(d.me, 100000, null, 'core.fall');
    const whileDead = d.me.slowTicks;
    for (let t = 0; t < sec(10) && !d.me.alive; t++) d.input();
    log('E3', { slowTicksWhileDead: whileDead, aliveAgain: d.me.alive, slowTicksAfterRespawn: d.me.slowTicks });
    expect(d.me.alive).toBe(true);
    expect(d.me.slowTicks).toBe(0);
  });

  it('E4 the same goo on an NPC (a player\'s Goo Gun on a Hyena Warrior): slowed the same, 0.55 of its speed', () => {
    const d = begin(hall({ roster: { trooper: 0, gunner: 0, heavy: 0, hyena: 1 } }));
    d.run(sec(1));
    const hy = [...d.match.npcs.values()].find((c) => c.alive)!;
    statusOf(d.match)(hy, { kind: 'slow', seconds: 2.5 }, d.me, 'core.goo_gun');
    log('E4', { npcSlowTicks: hy.slowTicks });
    expect(hy.slowTicks).toBe(sec(2.5));
  });
});
