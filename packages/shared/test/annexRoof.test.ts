import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, TICK_RATE, initPhysics, loadMap, type MapDocument, type PhysicsWorld } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { BUTTON_JUMP, BUTTON_SPRINT, stepMovement, type MoveState } from '../src/sim/movement.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const open = (): MapDocument => {
  const r = loadMap(readFileSync(new URL('../../../maps/pump_tower.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('map');
  return r.map;
};

/**
 * The Annex: players on both climbs sprint and jump from the galleries at 8 and 12 m towards the gap over the red doors
 * (between their tops at 9.4 m and the upper deck at 15.6 m). How many of them stand on the pump room's roof, west and
 * east: it has no wall at the back, so from there they are out of the map (the owner's play, 2027-01-01).
 */
function onTheRoof(map: MapDocument): { west: number; east: number } {
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES }, 1);
  const physics = (match as unknown as { physics: PhysicsWorld }).physics;
  const body = physics.createPlayerCollider();
  const out = { west: 0, east: 0 };
  for (const side of ['west', 'east'] as const) {
    const s = side === 'west' ? -1 : 1;
    for (const y of [8, 12]) for (const x of [17.6, 19, 20.5, 22]) for (const z of [-9.4, -10.8]) for (const to of [[13, -14], [13, -15.4]] as const) {
      const yaw = Math.atan2(s * (to[0] - x), to[1] - z);
      let b: MoveState = { pos: { x: s * x, y: y + 0.05, z }, velY: 0, grounded: true };
      for (let i = 0; i < TICK_RATE * 3; i++) {
        b = stepMovement(physics, body, b, { seq: i, forward: 1, right: 0, yaw, pitch: 0, buttons: BUTTON_SPRINT | (i % 14 > 3 ? BUTTON_JUMP : 0) }, 1, 1 / TICK_RATE);
        if (b.grounded && Math.abs(b.pos.x) < 15.5 && b.pos.z < -12.9 && b.pos.y > 9.2) {
          out[side]++;
          break;
        }
      }
    }
  }
  match.destroy();
  return out;
}

it('The Annex: nobody gets over the red doors onto the pump room roof', () => {
  expect(onTheRoof(open())).toEqual({ west: 0, east: 0 });
}, 60_000);

it('The Annex: without the walls over the red doors the same players do get out', () => {
  const map = open();
  const walls = map.entities.filter((e) => e.kind === 'block' && Math.abs(Math.abs(e.position[0]) - 16.2) < 0.05 && e.position[1] === 9.4 && e.position[2] === -14.2);
  expect(walls).toHaveLength(2);
  const out = onTheRoof({ ...map, entities: map.entities.filter((e) => !walls.includes(e)) });
  expect(out.west).toBeGreaterThan(0);
  expect(out.east).toBeGreaterThan(0);
}, 60_000);

it('The Annex: somebody on top of a blue panel in the control room is left there, not sent back', () => {
  const match = new Match(open(), { ...DEFAULT_DEATHMATCH_RULES, bots: 0 }, 1);
  const who = match.addHuman('a')!;
  const wait = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      match.queueInputs(who.slot, [{ seq: who.lastSeq + 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
      match.step();
    }
  };
  wait(60);
  for (const s of [-1, 1]) {
    who.move = { pos: { x: s * 9.8, y: 23.3, z: -18 }, velY: 0, grounded: false };
    wait(TICK_RATE * 9);
    expect(who.move.pos.y).toBeGreaterThan(22.9);
    expect(who.move.pos.x).toBeCloseTo(s * 9.8, 1);
  }
  match.destroy();
}, 60_000);
