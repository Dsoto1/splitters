// Ramming another vehicle works however the drivers' inputs reach the host: one at a time, or two and more in a bunch
// after a wait. A crash was looked for at the end of a tick alone; with two inputs in it a vehicle went from half a metre
// off to stopped dead against the other, and in one approach of twelve nothing happened.
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_USE, DEFAULT_DEATHMATCH_RULES, initPhysics, loadMap, type MapEntity, type PlayerInput } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface Mount {
  pos: { x: number; y: number; z: number };
  speed: number;
  health: number;
  def: { health: number };
}

const buggy = (id: string, x: number, yaw: number): MapEntity => ({ id, kind: 'mount', position: [x, 0, 16], model: 'troop_buggy', yaw, faction: null, respawnSeconds: null }) as MapEntity;

/** One buggy driven into another `gap` further on, its driver's inputs `bunch` at a time; the other parked, or driven at it (its inputs `other` at a time). */
function ram(bunch: number, gap: number, other = 0): { hurt: number; own: number; shoved: number; crashes: number } {
  const tiles = [];
  for (let x = 0; x < 12; x++) for (let y = 0; y < 5; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  const at = (other ? 50 : 34) + gap;
  map.entities.push(buggy('bug_1', 16, Math.PI / 2), buggy('bug_2', at, other ? -Math.PI / 2 : Math.PI / 2));
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  const match = new Match(r.map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 }, 3);
  const [a, b] = (match as unknown as { mounts: Mount[] }).mounts as [Mount, Mount];
  const drivers = (other ? [a, b] : [a]).map((m, i) => {
    const p = match.addHuman(`driver ${i}`)!;
    return { p, m, bunch: i ? other : bunch, seq: 0, held: [] as PlayerInput[] };
  });
  match.step();
  for (const d of drivers) d.p.move = { ...d.p.move, pos: { x: d.m.pos.x, y: 0, z: 13.6 }, velY: 0 };
  const input = (d: (typeof drivers)[number], forward: number, buttons = 0): PlayerInput => ({ seq: ++d.seq, forward, right: 0, yaw: d.p.yaw, pitch: 0, buttons });
  for (let t = 0; t < 40 && drivers.some((d) => !d.p.mount); t++) {
    for (const d of drivers) match.queueInputs(d.p.slot, [input(d, 0, !d.p.mount && t % 10 === 2 ? BUTTON_USE : 0)]);
    match.step();
  }
  expect(drivers.every((d) => d.p.mount)).toBe(true);
  let crashes = 0;
  for (let t = 0; t < 180; t++) {
    for (const d of drivers) {
      d.held.push(input(d, 1));
      if (t % d.bunch === d.bunch - 1) match.queueInputs(d.p.slot, d.held.splice(0));
    }
    crashes += match.step().filter((e) => e.e === 'crash').length;
  }
  const out = { hurt: b.def.health - b.health, own: a.def.health - a.health, shoved: b.pos.x - at, crashes };
  match.destroy();
  return out;
}

/** Twenty-four approaches, 4 cm apart: a metre of ways the last step can fall. */
const GAPS = Array.from({ length: 24 }, (_, k) => k * 0.04);

describe("a ram doesn't hang on how the inputs arrive", () => {
  it.each([1, 2, 3, 4, 6, 9])('into a parked buggy, inputs %i at a time: every approach hurts both and shoves the other', (bunch) => {
    const runs = GAPS.map((g) => ram(bunch, g));
    expect(runs.map((r) => r.crashes > 0 && r.hurt > 50 && r.own > 50 && r.shoved > 2)).toEqual(GAPS.map(() => true));
    // As hard as one at a time, give or take (where in its last step it meets the other).
    expect(Math.max(...runs.map((r) => r.hurt)) / Math.min(...runs.map((r) => r.hurt))).toBeLessThan(1.5);
  }, 120_000);

  it.each([[1, 4], [4, 1], [2, 2], [3, 6], [9, 9]])('head on, both driven, inputs %i and %i at a time', (one, two) => {
    const runs = GAPS.filter((_, k) => k % 3 === 0).map((g) => ram(one, g, two));
    expect(runs.map((r) => r.crashes > 0 && r.hurt > 50 && r.own > 50)).toEqual(runs.map(() => true));
  }, 120_000);
});
