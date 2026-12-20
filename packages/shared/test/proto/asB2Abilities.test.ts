/**
 * AS-B2 remaining items (lead's task 3, 2026-12-21): (b) temporary abilities for players: the existing power-ups and
 * the UAV as timed effects: duration, a second take (stack or refresh), death, a round restart, a portal, a vehicle,
 * and a player sending no input. Observations to $ASB2_OUT. Study branch proto/as-b2: never merges.
 */
import { appendFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_ITEMS, DEFAULT_DEATHMATCH_RULES, TICK_RATE, initPhysics, type ItemDefinition, type MapDocument, type MapEntity } from '../../src/index.ts';
import { Match, initNavigation, type Combatant } from '../../src/match.ts';
import { makeMap } from '../helpers.ts';
import { Driver, loaded } from '../kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
const sec = (s: number) => Math.round(s * TICK_RATE);
const OUT = process.env.ASB2_OUT;
const log = (...a: unknown[]) => { if (OUT) appendFileSync(OUT, `AS-B2 ${a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}\n`); };
const W = -Math.PI / 2;
const E = Math.PI / 2;

const TIMED = CORE_ITEMS.filter((i) => i.effect.kind === 'powerup' || i.effect.kind === 'uav');

/** Two rooms joined only by a portal pair (as portals.test.ts), and a parked jeep in room A's corner. */
function rooms(): MapDocument {
  const map = makeMap([{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }, { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 }], [[-2, 0, 0], [18, 0, 0]]);
  const portal = (id: string, position: [number, number, number], yaw: number): MapEntity => ({ id, kind: 'portal', position, yaw, size: [2.4, 3.2], pair: 'a', startEnabled: true });
  map.entities.push(portal('portal_a', [3.6, 0, 0], W), portal('portal_b', [12.4, 0, 0], E));
  return map;
}
function yard(): MapDocument {
  const tiles = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `yd${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  map.entities.push({ id: 'mount_0', kind: 'mount', model: 'gun_jeep', position: [8, 0, 8], yaw: 0, faction: null, respawnSeconds: null } as MapEntity);
  return map;
}

type M = { kill(v: Combatant, k: Combatant | null, w: string): void; applyItem(c: Combatant, i: ItemDefinition): boolean; uavUntil: Map<string, number>; damage(v: Combatant, a: number, k: Combatant | null, w: string): void; enterMount(c: Combatant): boolean; mounts: { pos: { x: number; y: number; z: number } }[] };
const inner = (m: Match) => m as unknown as M;
/** Seconds of the effect left on `c`. */
function left(m: Match, c: Combatant, item: ItemDefinition): number {
  const e = item.effect as { kind: string; powerup?: string };
  let t: number;
  if (e.kind === 'uav') t = Math.max(0, ...[...inner(m).uavUntil.values()].map((u) => u - m.tick));
  else if (e.powerup === 'speed') t = c.speedTicks;
  else if (e.powerup === 'damage') t = c.damageTicks;
  else t = (c.power as Record<string, number>)[e.powerup!]!;
  return +(t / TICK_RATE).toFixed(2);
}
function start(map: MapDocument): Driver {
  const match = new Match(loaded(map), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, 5);
  const me = match.addHuman('me')!;
  const d = new Driver(match, me);
  d.run(2);
  return d;
}

describe('AS-B2 task 3 (b) · temporary abilities (power-ups, UAV)', () => {
  it('A1 duration, a second take, death, a restart, a portal, a vehicle, no input', () => {
    for (const item of TIMED) {
      const row: Record<string, unknown> = { item: item.id, seconds: (item.effect as { seconds: number }).seconds };
      // Duration, input every tick.
      {
        const d = start(rooms());
        inner(d.match).applyItem(d.me, item);
        let t = 0;
        while (left(d.match, d.me, item) > 0 && t < sec(200)) { d.input(); t++; }
        row.lasted = +(t / TICK_RATE).toFixed(2);
      }
      // A second take 5 s in.
      {
        const d = start(rooms());
        inner(d.match).applyItem(d.me, item);
        d.run(sec(5));
        const before = left(d.match, d.me, item);
        inner(d.match).applyItem(d.me, item);
        row.secondTake = { before, after: left(d.match, d.me, item) };
      }
      // Death and respawn.
      {
        const d = start(rooms());
        inner(d.match).applyItem(d.me, item);
        d.run(sec(1));
        // (Overdrive makes its holder immune to damage, so death is the kill itself, as a fall out of the map is.)
        inner(d.match).kill(d.me, null, 'core.fall');
        const died = !d.me.alive;
        const dead = left(d.match, d.me, item);
        let t = 0;
        while (!d.me.alive && t < sec(20)) { d.input({ buttons: 1 }); t++; }
        row.death = { died, whileDead: dead, afterRespawn: d.me.alive ? left(d.match, d.me, item) : 'not respawned' };
      }
      // Round restart.
      {
        const d = start(rooms());
        inner(d.match).applyItem(d.me, item);
        d.run(sec(1));
        d.match.restartMatch();
        d.run(3);
        row.restart = left(d.match, d.me, item);
      }
      // Through a portal: walk east from room A into portal A, out of B.
      {
        const d = start(rooms());
        d.place(1, 0, 0, E);
        inner(d.match).applyItem(d.me, item);
        const before = left(d.match, d.me, item);
        d.run(sec(2), { forward: 1, yaw: E });
        row.portal = { through: d.me.move.pos.x > 12.5, before, after2s: left(d.match, d.me, item) };
      }
      // In a vehicle: get in a jeep and sit 3 s.
      {
        const d = start(yard());
        const j = inner(d.match).mounts[0]!;
        d.place(j.pos.x + 1, 0, j.pos.z);
        inner(d.match).applyItem(d.me, item);
        const before = left(d.match, d.me, item);
        const inCar = inner(d.match).enterMount.call(d.match, d.me);
        d.run(sec(3));
        row.vehicle = { inCar, before, after3s: left(d.match, d.me, item) };
      }
      // No input for 3 s (a stalled connection): the match steps, the player sends nothing.
      {
        const d = start(rooms());
        inner(d.match).applyItem(d.me, item);
        const before = left(d.match, d.me, item);
        for (let k = 0; k < sec(3); k++) d.match.step();
        row.noInput = { before, after3s: left(d.match, d.me, item) };
      }
      // What it leaves on the player's record.
      {
        const d = start(rooms());
        const rec = () => ({ kills: d.me.kills, deaths: d.me.deaths, objective: d.me.objective, assists: d.me.assists });
        const before = JSON.stringify(rec());
        inner(d.match).applyItem(d.me, item);
        d.run(sec(2));
        row.recordUnchanged = JSON.stringify(rec()) === before;
      }
      log('A1', row);
    }
    expect(TIMED.length).toBeGreaterThan(5);
  });
});
