import { beforeAll, describe, expect, it } from 'vitest';
import { Match, initNavigation } from '../src/match.ts';
import { BODY_SIZES, DEFAULT_RULES, initPhysics, type MapDocument } from '../src/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * LADDER-TOP: the rungs lift a body up to half a metre past the ladder's top while it goes in over the edge. Under a low
 * roof there isn't the room: a large body's head came against the roof's edge, and it hung there for as long as it went on
 * climbing, a person as well as a bot (Maple Court's (27, 3.8, 104), Ironhold Prison's four towers).
 */
const tower = (roof: number): MapDocument => {
  const tiles = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[2, 0, 2], [20, 0, 20]]);
  const block = (id: string, position: [number, number, number], size: [number, number, number]) => ({ id, kind: 'block', position, size, yaw: 0, material: 'core.pbr_planks', tint: '#8a6440', behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 }) as unknown as MapDocument['entities'][number];
  map.entities.push(
    block('floor', [12, 0, 12], [5, 3.6, 5]),
    // (Its eaves 0.3 m out over the floor's edge.)
    block('roof', [12, 3.6 + roof, 12], [5.6, 0.2, 5.6]),
    { id: 'ladder', kind: 'ladder', position: [14.75, 0, 12], yaw: Math.PI / 2, height: 3.6, width: 0.9 } as MapDocument['entities'][number],
  );
  return map;
};

/** Seconds a person needs from the ladder's foot onto the floor, holding forward; null: not in 6 s. */
const climb = (roof: number, size: keyof typeof BODY_SIZES): number | null => {
  const m = new Match(tower(roof), { ...DEFAULT_RULES['core.tdm'], scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  const me = m.addHuman('p')!;
  m.step();
  Object.assign(me, { size: BODY_SIZES[size].scale });
  me.move = { pos: { x: 15.4, y: 0.02, z: 12 }, velY: 0, grounded: true };
  let up: number | null = null;
  for (let i = 1; i <= 360 && up === null; i++) {
    m.queueInputs(me.slot, [{ seq: i, forward: 1, right: 0, yaw: -Math.PI / 2, pitch: 0, buttons: 0 }]);
    m.step();
    if (me.move.pos.x < 14.1 && me.move.grounded && me.move.pos.y > 3.5) up = i / 60;
  }
  m.destroy();
  return up;
};

describe('the top of a ladder under a low roof', () => {
  it.each(['small', 'standard', 'large'] as const)('a person holding forward gets onto the floor, 2.4 m under its roof: %s', (size) => {
    const t = climb(2.4, size);
    expect(t).not.toBeNull();
    expect(t!).toBeLessThan(3);
  });

  it('and as before with no roof near', () => {
    expect((['small', 'standard', 'large'] as const).map((s) => climb(6, s) !== null)).toEqual([true, true, true]);
  });
});
